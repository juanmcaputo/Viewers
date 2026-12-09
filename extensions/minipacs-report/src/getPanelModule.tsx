import React from 'react';
import ReportPanel from './panels/ReportPanel';

export default function getPanelModule({ servicesManager }) {
  // El mismo servicio que usa el visor de informes (registrado en index.ts)
  const reportService = servicesManager.services.minipacsReportService;

  return [
    {
      name: 'report',
      iconName: 'clipboard',
      label: 'Informe médico',

      component: () => (
        <ReportPanel
          reportService={reportService}
          servicesManager={servicesManager}
        />
      ),
    },
  ];
}
