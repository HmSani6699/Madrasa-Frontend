import axiosInstance from '../api/axiosInstance';
import endpoints from '../api/endpoints';

const smsService = {
  getOverview: async () => {
    const response = await axiosInstance.get(endpoints.portal.smsOverview);
    return response.data;
  },

  getBalance: async () => {
    const response = await axiosInstance.get(endpoints.portal.smsBalance);
    return response.data;
  },

  getClasses: async () => {
    const response = await axiosInstance.get(endpoints.portal.smsClasses);
    return response.data;
  },

  searchRecipients: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.portal.smsRecipients, { params });
    return response.data;
  },

  estimateCost: async (payload = {}) => {
    const response = await axiosInstance.post(endpoints.portal.smsEstimate, payload);
    return response.data;
  },

  broadcast: async (payload = {}) => {
    const response = await axiosInstance.post(endpoints.portal.smsBroadcast, payload);
    return response.data;
  },

  getLogs: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.portal.smsLogs, { params });
    return response.data;
  },

  getRecharges: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.portal.smsRecharges, { params });
    return response.data;
  },

  submitRecharge: async (payload = {}) => {
    const response = await axiosInstance.post(endpoints.portal.smsRechargeRequest, payload);
    return response.data;
  },

  getSettings: async () => {
    const response = await axiosInstance.get(endpoints.portal.smsSettings);
    return response.data;
  },

  updateSettings: async (payload = {}) => {
    const response = await axiosInstance.put(endpoints.portal.smsSettings, payload);
    return response.data;
  },
};

export default smsService;
