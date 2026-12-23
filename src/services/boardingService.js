import axiosInstance from "../api/axiosInstance";

const BASE = "/boarding/v1";

const boardingService = {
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

  // Admission students & Boarding students (server-filtered & paginated)
  getAdmissionStudents: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/admission-students`, { ...config, params });
    return res.data;
  },
  getBoardingStudents: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/students`, { ...config, params });
    return res.data;
  },
  exportBoardingStudentsCsv: async (params = {}) => {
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
  updateBoardingStudent: async (id, data) => {
    const res = await axiosInstance.put(`${BASE}/students/${id}`, data);
    return res.data;
  },
  deleteBoardingStudent: async (id) => {
    const res = await axiosInstance.delete(`${BASE}/students/${id}`);
    return res.data;
  },

  // Meal Schedules & Weekly Menu
  getSchedules: async (config = {}) => {
    const res = await axiosInstance.get(`${BASE}/schedules`, config);
    return res.data;
  },
  updateSchedule: async (id, data) => {
    const res = await axiosInstance.put(`${BASE}/schedules/${id}`, data);
    return res.data;
  },

  // Daily Roster & Guest Meals (server-filtered & paginated)
  getDailyRoster: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/daily-roster`, { ...config, params });
    return res.data;
  },
  exportDailyRoster: async (params = {}) => {
    const res = await axiosInstance.get(`${BASE}/daily-roster/export`, { params });
    return res.data;
  },
  toggleMeal: async (data) => {
    const res = await axiosInstance.patch(`${BASE}/daily-roster/toggle`, data);
    return res.data;
  },
  bulkToggleMeals: async (data) => {
    const res = await axiosInstance.post(`${BASE}/daily-roster/bulk-toggle`, data);
    return res.data;
  },
  deliverMeals: async (data) => {
    const res = await axiosInstance.post(`${BASE}/daily-roster/deliver`, data);
    return res.data;
  },
  addGuestMeal: async (data) => {
    const res = await axiosInstance.post(`${BASE}/guest-meals`, data);
    return res.data;
  },
  deleteGuestMeal: async (id) => {
    const res = await axiosInstance.delete(`${BASE}/guest-meals/${id}`);
    return res.data;
  },

  // Bazar & Expenses (server-filtered & paginated)
  getBazarList: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/bazar`, { ...config, params });
    return res.data;
  },
  createBazarEntry: async (data) => {
    const res = await axiosInstance.post(`${BASE}/bazar`, data);
    return res.data;
  },
  deleteBazarEntry: async (id) => {
    const res = await axiosInstance.delete(`${BASE}/bazar/${id}`);
    return res.data;
  },

  // Dry Inventory (server-filtered & paginated)
  getInventory: async (params = {}, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/inventory`, { ...config, params });
    return res.data;
  },
  createInventoryItem: async (data) => {
    const res = await axiosInstance.post(`${BASE}/inventory`, data);
    return res.data;
  },
  updateInventoryItem: async (id, data) => {
    const res = await axiosInstance.put(`${BASE}/inventory/${id}`, data);
    return res.data;
  },
  adjustInventoryStock: async (id, data) => {
    const res = await axiosInstance.post(`${BASE}/inventory/${id}/adjust`, data);
    return res.data;
  },
  deleteInventoryItem: async (id) => {
    const res = await axiosInstance.delete(`${BASE}/inventory/${id}`);
    return res.data;
  },

  // Billing, Meal Rate & Reports (server-filtered & paginated)
  getBills: async (monthOrParams, config = {}) => {
    const params =
      typeof monthOrParams === "string"
        ? { month: monthOrParams }
        : monthOrParams || {};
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
  getKitchenSlip: async (date, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/reports/kitchen-slip`, {
      ...config,
      params: date ? { date } : {},
    });
    return res.data;
  },
  getMonthlyReport: async (month, config = {}) => {
    const res = await axiosInstance.get(`${BASE}/reports/monthly`, {
      ...config,
      params: month ? { month } : {},
    });
    return res.data;
  },
};

export default boardingService;
