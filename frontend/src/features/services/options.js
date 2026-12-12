import { ENVIRONMENTS, ENVIRONMENT_LABEL, MONITORING_METHODS, MONITORING_METHOD_LABEL, SERVICE_STATUSES, SERVICE_STATUS_LABEL } from '../../lib/constants.js'

export const envOptions = ENVIRONMENTS.map((v) => ({ value: v, label: ENVIRONMENT_LABEL[v] }))
export const methodOptions = MONITORING_METHODS.map((v) => ({ value: v, label: MONITORING_METHOD_LABEL[v] }))
export const statusOptions = SERVICE_STATUSES.map((v) => ({ value: v, label: SERVICE_STATUS_LABEL[v] }))

