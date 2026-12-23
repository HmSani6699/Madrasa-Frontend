import axiosInstance from '../api/axiosInstance';
import endpoints from '../api/endpoints';

const eventService = {
  getEvents: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.events.list, { params, ...config });
    return response.data;
  },

  getStats: async (config = {}) => {
    const response = await axiosInstance.get(endpoints.events.stats, config);
    return response.data;
  },

  getById: async (id, config = {}) => {
    const response = await axiosInstance.get(endpoints.events.byId(id), config);
    return response.data;
  },

  getFeed: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.events.feed, { params, ...config });
    return response.data;
  },

  createEvent: async (payload) => {
    const response = await axiosInstance.post(endpoints.events.list, payload);
    return response.data;
  },

  updateEvent: async (id, payload) => {
    const response = await axiosInstance.put(endpoints.events.byId(id), payload);
    return response.data;
  },

  updateStatus: async (id, payload) => {
    const response = await axiosInstance.patch(endpoints.events.status(id), payload);
    return response.data;
  },

  deleteEvent: async (id) => {
    const response = await axiosInstance.delete(endpoints.events.byId(id));
    return response.data;
  },
};

export default eventService;
