import axiosInstance from "../api/axiosInstance";

const BASE = "/transport/v1";

const transportService = {
  // Dashboard KPI & summary
  getDashboard: async (date, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/dashboard`, {
      ...config,
      params: date ? { date } : {},
    });
    return res.data;
  },
  getAnalytics: async (date, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/analytics`, {
      ...config,
      params: date ? { date } : {},
    });
    return res.data;
  },

  // Vehicles & Drivers (server-filtered & paginated)
  getVehicles: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/vehicles`, { ...config, params });
    return res.data;
  },
  createVehicle: async (data) => {
    const res = await axiosInstance.post(`${BASE}/vehicles`, data);
    return res.data;
  },
  updateVehicle: async (id, data) => {
    const res = await axiosInstance.put(`${BASE}/vehicles/${id}`, data);
    return res.data;
  },
  deleteVehicle: async (id) => {
    const res = await axiosInstance.delete(`${BASE}/vehicles/${id}`);
    return res.data;
  },

  // Routes & Stoppages (server-filtered & paginated)
  getRoutes: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/routes`, { ...config, params });
    return res.data;
  },
  createRoute: async (data) => {
    const res = await axiosInstance.post(`${BASE}/routes`, data);
    return res.data;
  },
  updateRoute: async (id, data) => {
    const res = await axiosInstance.put(`${BASE}/routes/${id}`, data);
    return res.data;
  },
  deleteRoute: async (id) => {
    const res = await axiosInstance.delete(`${BASE}/routes/${id}`);
    return res.data;
  },

  // Admission & Transport Students (server-filtered & paginated)
  getAdmissionStudents: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/admission-students`, { ...config, params });
    return res.data;
  },
  getTransportStudents: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/students`, { ...config, params });
    return res.data;
  },
  exportTransportStudentsCsv: async (params = {}) => {
    const res = await axiosInstance.get(`${BASE}/students/export`, {
      params,
      responseType: "blob",
    });
    return res.data;
  },
  enrollStudent: async (data) => {
    const res = await axiosInstance.post(`${BASE}/students`, data);
    return res.data;
  },
  bulkEnrollStudents: async (data) => {
    const res = await axiosInstance.post(`${BASE}/students/bulk`, data);
    return res.data;
  },
  updateTransportStudent: async (id, data) => {
    const res = await axiosInstance.put(`${BASE}/students/${id}`, data);
    return res.data;
  },
  deleteTransportStudent: async (id) => {
    const res = await axiosInstance.delete(`${BASE}/students/${id}`);
    return res.data;
  },

  // Daily Pickup & Drop Roster (server-filtered & paginated)
  getDailyTrips: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/daily-trips`, { ...config, params });
    return res.data;
  },
  updateTripStatus: async (data) => {
    const res = await axiosInstance.patch(`${BASE}/daily-trips/status`, data);
    return res.data;
  },
  bulkUpdateTripStatus: async (data) => {
    const res = await axiosInstance.post(`${BASE}/daily-trips/bulk-status`, data);
    return res.data;
  },

  // Fuel & Maintenance Expenses (server-filtered & paginated)
  getExpenses: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/expenses`, { ...config, params });
    return res.data;
  },
  createExpense: async (data) => {
    const res = await axiosInstance.post(`${BASE}/expenses`, data);
    return res.data;
  },
  deleteExpense: async (id) => {
    const res = await axiosInstance.delete(`${BASE}/expenses/${id}`);
    return res.data;
  },

  // Monthly Transport Billing (server-filtered & paginated)
  getBills: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/bills`, { ...config, params });
    return res.data;
  },
  generateMonthlyBills: async (data) => {
    const res = await axiosInstance.post(`${BASE}/bills/generate`, data);
    return res.data;
  },
  collectBillPayment: async (id, data) => {
    const res = await axiosInstance.post(`${BASE}/bills/${id}/collect`, data);
    return res.data;
  },
};

export default transportService;
