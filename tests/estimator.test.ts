import assert from 'node:assert/strict';
import test from 'node:test';
import { ABES_CLOUD_RATE_CARD, SYSTEM_PARAMETERS } from '../src/config/cloudwise.config';
import {
  calculateBreakEven,
  calculateNeededInstances,
  estimateWorkload,
  optimizeMixedPlan,
  simulateElasticity,
} from '../src/lib/estimator';
import { DECISION_RULES } from '../src/lib/recommender';
import type { WorkloadInput } from '../src/lib/types';

function makeBaseInput(overrides: Partial<WorkloadInput> = {}): WorkloadInput {
  return {
    name: 'Test Workload',
    users: 200,
    trafficCurve: Array(24).fill(70),
    storageGb: 100,
    dataOutGb: 50,
    osControlNeeded: false,
    dataMustStayOnCampus: false,
    sharedConsortium: false,
    preferredIaasSize: 'auto',
    ...overrides,
  };
}

test('calculateNeededInstances enforces ceiling formula and minInstances = 1', () => {
  // Small VM capacity = 100 req/s, target = 70% => effective = 70 req/s
  assert.equal(calculateNeededInstances(0, 100), 1);
  assert.equal(calculateNeededInstances(70, 100), 1);
  assert.equal(calculateNeededInstances(71, 100), 2);
  assert.equal(calculateNeededInstances(140, 100), 2);
  assert.equal(calculateNeededInstances(141, 100), 3);
  // PaaS capacity = 150 req/s, effective = 105 req/s
  assert.equal(calculateNeededInstances(105, 150), 1);
  assert.equal(calculateNeededInstances(106, 150), 2);
  assert.equal(SYSTEM_PARAMETERS.targetUtilisation, 0.7);
  assert.equal(SYSTEM_PARAMETERS.minInstances, 1);
  assert.equal(SYSTEM_PARAMETERS.scaleUpDelayHours, 1);
});

test('simulateElasticity catches SLA breach hours caused by 1-hour scale-up delay', () => {
  const curve = Array(24).fill(10);
  curve[10] = 200; // sudden jump at 10:00 (needs 3 Small VMs vs 1 at 09:00)
  curve[11] = 200; // stays at 200 (now 3 are active)
  const sim = simulateElasticity(curve, 100, 4, 'Small');

  assert.equal(sim.peakInstances, 3);
  assert.deepEqual(sim.slaBreachHours, [10]);
  assert.equal(sim.hourly[10].neededInstances, 3);
  assert.equal(sim.hourly[10].activeInstances, 1);
  assert.equal(sim.hourly[11].activeInstances, 3);
  assert.ok(sim.overProvisioningWastePct > 50);
  assert.ok(sim.monthlySavingsInr > 0);
});

test('simulateElasticity handles wrap-around spike at hour 0', () => {
  const curve = Array(24).fill(10);
  curve[0] = 200;
  const sim = simulateElasticity(curve, 100, 4, 'Small');
  assert.deepEqual(sim.slaBreachHours, [0]);
});

test('estimateWorkload computes exact ABES Cloud monthly costs for flat curve', () => {
  const input = makeBaseInput({
    users: 100,
    trafficCurve: Array(24).fill(70), // 1 Small VM at 70 req/s
    storageGb: 50,
    dataOutGb: 20,
    preferredIaasSize: 'small',
  });
  const result = estimateWorkload(input);

  const storageExpected = 50 * ABES_CLOUD_RATE_CARD.storagePerGbMonthInr; // 100
  const transferExpected = 20 * ABES_CLOUD_RATE_CARD.dataTransferOutPerGbInr; // 100

  const onDemand = result.costOptions.find((o) => o.id === 'iaas-on-demand')!;
  assert.equal(onDemand.computeInr, 720 * 4); // 2880
  assert.equal(onDemand.storageInr, storageExpected);
  assert.equal(onDemand.transferInr, transferExpected);
  assert.equal(onDemand.totalInr, 3080);

  const reserved = result.costOptions.find((o) => o.id === 'iaas-reserved')!;
  assert.equal(reserved.computeInr, 720 * 4 * 0.6); // 1728
  assert.equal(reserved.totalInr, 1928);

  const paas = result.costOptions.find((o) => o.id === 'paas')!;
  assert.equal(paas.computeInr, 720 * 6); // 4320
  assert.equal(paas.totalInr, 4520);

  const saas = result.costOptions.find((o) => o.id === 'saas')!;
  assert.equal(saas.computeInr, 100 * 150); // 15000
  assert.equal(saas.storageInr, 0);
  assert.equal(saas.transferInr, 0);

  const onPrem = result.costOptions.find((o) => o.id === 'on-premise')!;
  assert.equal(onPrem.computeInr, 9666.67); // 240000/36 + 3000
});

test('optimizeMixedPlan never exceeds pure on-demand or pure reserved', () => {
  const curve = [
    15, 10, 10, 10, 15, 25, 60, 120, 220, 340, 360, 280,
    210, 250, 320, 300, 220, 130, 80, 50, 35, 25, 20, 15,
  ];
  const mixed = optimizeMixedPlan(curve, 'small', 200, 250);
  const allOnDemand = mixed.sweep[0].totalComputeMonthlyInr;
  const allReserved = mixed.sweep[mixed.sweep.length - 1].totalComputeMonthlyInr;

  assert.ok(mixed.totalComputeMonthlyInr <= allOnDemand);
  assert.ok(mixed.totalComputeMonthlyInr <= allReserved);
  assert.ok(mixed.optimalReservedInstances >= 0 && mixed.optimalReservedInstances <= mixed.peakInstances);
});

test('calculateBreakEven finds exact crossover month', () => {
  const be = calculateBreakEven(1, {
    iaasOnDemand: 13000, // diff = 10000/mo => 240000/10000 = month 24
    iaasReserved: 10000, // diff = 7000/mo => ceil(240000/7000) = month 35
    iaasMixed: 8000, // diff = 5000/mo => month 48
    paas: 15000, // diff = 12000/mo => month 20
    saas: 2000, // never breaks even vs 3000/mo opex
  });

  assert.equal(be.breakEvenMonths.vsIaasOnDemand, 24);
  assert.equal(be.breakEvenMonths.vsIaasReserved, 35);
  assert.equal(be.breakEvenMonths.vsIaasMixed, 48);
  assert.equal(be.breakEvenMonths.vsPaas, 20);
  assert.equal(be.breakEvenMonths.vsSaas, null);
});

test('recommendation engine covers all service and deployment models cleanly', () => {
  assert.equal(DECISION_RULES.filter((r) => r.category === 'service').length, 4);
  assert.equal(DECISION_RULES.filter((r) => r.category === 'deployment').length, 4);

  // OS control => IaaS
  const iaasRec = estimateWorkload(makeBaseInput({ osControlNeeded: true })).recommendation;
  assert.equal(iaasRec.serviceModel, 'IaaS');
  assert.equal(iaasRec.serviceRuleId, 'SM-1');

  // Campus residency with moderate traffic => Private
  const privateRec = estimateWorkload(
    makeBaseInput({ dataMustStayOnCampus: true, dataOutGb: 100 })
  ).recommendation;
  assert.equal(privateRec.deploymentModel, 'Private');
  assert.equal(privateRec.deploymentRuleId, 'DM-2');

  // Campus residency with high egress => Hybrid
  const hybridRec = estimateWorkload(
    makeBaseInput({ dataMustStayOnCampus: true, dataOutGb: 600 })
  ).recommendation;
  assert.equal(hybridRec.deploymentModel, 'Hybrid');
  assert.equal(hybridRec.deploymentRuleId, 'DM-1');

  // Consortium => Community
  const communityRec = estimateWorkload(
    makeBaseInput({ sharedConsortium: true })
  ).recommendation;
  assert.equal(communityRec.deploymentModel, 'Community');
  assert.equal(communityRec.deploymentRuleId, 'DM-3');

  // Low users & modest traffic => SaaS
  const saasRec = estimateWorkload(
    makeBaseInput({ users: 15, trafficCurve: Array(24).fill(10) })
  ).recommendation;
  assert.equal(saasRec.serviceModel, 'SaaS');
  assert.equal(saasRec.serviceRuleId, 'SM-3');

  // High users & bursty => PaaS + Public
  const burst = Array(24).fill(30);
  burst[12] = 400;
  burst[19] = 450;
  const paasRec = estimateWorkload(
    makeBaseInput({ users: 500, trafficCurve: burst })
  ).recommendation;
  assert.equal(paasRec.serviceModel, 'PaaS');
  assert.equal(paasRec.deploymentModel, 'Public');
});
