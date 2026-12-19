import type { WorkloadInput } from './types';

export interface WorkloadTemplate {
  id: string;
  label: string;
  badge: string;
  description: string;
  input: WorkloadInput;
}

export const WORKLOAD_TEMPLATES: WorkloadTemplate[] = [
  {
    id: 'college-erp',
    label: 'College ERP',
    badge: 'Campus',
    description: 'ABES attendance & grades portal: strong 9 AM–5 PM spikes, campus data residency.',
    input: {
      name: 'ABES College ERP',
      users: 850,
      trafficCurve: [
        12, 8, 6, 6, 8, 15, 35, 95, 210, 340, 380, 310,
        240, 290, 350, 320, 260, 150, 95, 65, 45, 30, 22, 16,
      ],
      storageGb: 450,
      dataOutGb: 280,
      osControlNeeded: false,
      dataMustStayOnCampus: true,
      sharedConsortium: false,
      preferredIaasSize: 'auto',
    },
  },
  {
    id: 'food-delivery',
    label: 'Food Delivery',
    badge: 'Startup',
    description: 'Lunch & dinner surges (12–2 PM and 7–10 PM) with quiet overnight hours.',
    input: {
      name: 'CampusBite Food Delivery',
      users: 420,
      trafficCurve: [
        25, 18, 12, 10, 12, 20, 35, 55, 85, 110, 160, 320,
        460, 410, 210, 120, 145, 240, 390, 520, 480, 310, 165, 65,
      ],
      storageGb: 180,
      dataOutGb: 620,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
      sharedConsortium: false,
      preferredIaasSize: 'auto',
    },
  },
  {
    id: 'hackathon-portal',
    label: 'Hackathon Portal',
    badge: 'Spiky',
    description: 'Very sharp deadline spikes near submission close, quiet most of the day.',
    input: {
      name: 'ABES Hackathon Portal',
      users: 600,
      trafficCurve: [
        15, 10, 8, 8, 10, 12, 18, 30, 55, 120, 145, 130,
        110, 125, 140, 155, 165, 210, 290, 360, 420, 560, 610, 180,
      ],
      storageGb: 120,
      dataOutGb: 350,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
      sharedConsortium: false,
      preferredIaasSize: 'auto',
    },
  },
  {
    id: 'steady-saas-crm',
    label: 'Startup CRM',
    badge: 'SaaS Fit',
    description: 'Small team with steady internal traffic — ideal candidate for turnkey SaaS.',
    input: {
      name: 'Incubation Cell CRM',
      users: 40,
      trafficCurve: [
        4, 3, 2, 2, 2, 3, 6, 12, 24, 32, 36, 34,
        28, 30, 35, 34, 28, 18, 12, 9, 7, 6, 5, 4,
      ],
      storageGb: 45,
      dataOutGb: 60,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
      sharedConsortium: false,
      preferredIaasSize: 'auto',
    },
  },
  {
    id: 'ml-lab-cluster',
    label: 'Custom Linux Lab',
    badge: 'IaaS Fit',
    description: 'Research workload requiring custom kernel drivers, Docker runtime & root OS access.',
    input: {
      name: 'AI/ML Custom Kernel Lab',
      users: 120,
      trafficCurve: [
        60, 55, 50, 50, 55, 65, 90, 140, 210, 240, 260, 250,
        220, 245, 265, 255, 230, 195, 160, 140, 120, 100, 85, 70,
      ],
      storageGb: 1200,
      dataOutGb: 450,
      osControlNeeded: true,
      dataMustStayOnCampus: true,
      sharedConsortium: false,
      preferredIaasSize: 'auto',
    },
  },
  {
    id: 'intercollege-library',
    label: 'Consortium Library',
    badge: 'Community',
    description: 'Shared digital archive across AKTU partner colleges with moderate daytime traffic.',
    input: {
      name: 'AKTU Digital Library Hub',
      users: 500,
      trafficCurve: [
        15, 10, 8, 8, 10, 18, 32, 65, 120, 175, 190, 170,
        140, 160, 185, 175, 145, 110, 85, 70, 55, 38, 26, 20,
      ],
      storageGb: 800,
      dataOutGb: 520,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
      sharedConsortium: true,
      preferredIaasSize: 'auto',
    },
  },
];
