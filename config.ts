/** Central place every other file reads env-configurable URLs from. */
export const config = {
  baseUrl: process.env.BASE_URL ?? 'http://localhost:5099',
  masterDataUrl: process.env.MASTER_DATA_URL ?? 'http://localhost:8081/master-data',
  studentServiceUrl: process.env.STUDENT_SERVICE_URL ?? 'http://localhost:8082/student-service',
  admissionServiceUrl: process.env.ADMISSION_SERVICE_URL ?? 'http://localhost:8093/admission-service',
  tenantId: process.env.TENANT_ID ?? 'e2etest',
};
