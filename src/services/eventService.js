import axiosInstance from '../api/axiosInstance';
import endpoints from '../api/endpoints';

const eventService = {
  getEvents: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.events.list, { params });
    return response.data;
  },

  getFeed: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.events.feed, { params });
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

  deleteEvent: async (id) => {
    const response = await axiosInstance.delete(endpoints.events.byId(id));
    return response.data;
  },
};

export default eventService;
