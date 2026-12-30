import axiosInstance from '../api/axiosInstance';
import endpoints from '../api/endpoints';

const adminService = {
  getDashboard: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.dashboard, { params });
    return response.data;
  },

  getSettings: async () => {
    const response = await axiosInstance.get(endpoints.admin.settings);
    return response.data;
  },

  updateSuperAdminProfile: async (profileData) => {
    const response = await axiosInstance.put(endpoints.admin.updateProfile, profileData);
    return response.data;
  },

  changeSuperAdminPassword: async (passwordData) => {
    const response = await axiosInstance.put(endpoints.admin.changePassword, passwordData);
    return response.data;
  },

  updateSystemSettings: async (systemData) => {
    const response = await axiosInstance.put(endpoints.admin.updateSystemSettings, systemData);
    return response.data;
  },

  getUsers: async () => {
    const response = await axiosInstance.get(endpoints.admin.users);
    return response.data;
  },
  
  updateUser: async (id, userData) => {
    const response = await axiosInstance.put(`${endpoints.admin.users}/${id}`, userData);
    return response.data;
  },

  getMadrasas: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.madrasas, { params });
    return response.data;
  },

  previewBillingOnboarding: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.billingPreview, { params });
    return response.data;
  },

  getBillingOverview: async () => {
    const response = await axiosInstance.get(endpoints.admin.billingOverview);
    return response.data;
  },

  getBillingMadrasas: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.billingMadrasas, { params });
    return response.data;
  },

  getBillingInvoices: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.billingInvoices, { params });
    return response.data;
  },

  getBillingReminders: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.billingReminders, { params });
    return response.data;
  },

  getMadrasaInvoices: async (id, params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.billingMadrasaInvoices(id), { params });
    return response.data;
  },

  recordBillingPayment: async (id, data) => {
    const response = await axiosInstance.post(endpoints.admin.billingRecordPayment(id), data);
    return response.data;
  },

  grantBillingGracePeriod: async (id, data) => {
    const response = await axiosInstance.post(endpoints.admin.billingGracePeriod(id), data);
    return response.data;
  },

  toggleBillingStatus: async (id, data = {}) => {
    const response = await axiosInstance.post(endpoints.admin.billingToggleStatus(id), data);
    return response.data;
  },

  runDailyBillingJob: async (data = {}) => {
    const response = await axiosInstance.post(endpoints.admin.billingRunDailyJob, data);
    return response.data;
  },

  createMadrasa: async (madrasaData) => {
    const response = await axiosInstance.post(endpoints.admin.madrasas, madrasaData);
    return response.data;
  },

  updateMadrasa: async (id, madrasaData) => {
    const response = await axiosInstance.put(`${endpoints.admin.madrasas}/${id}`, madrasaData);
    return response.data;
  },

  deleteMadrasa: async (id) => {
    const response = await axiosInstance.delete(`${endpoints.admin.madrasas}/${id}`);
    return response.data;
  },

  resetMadrasaPassword: async (id, newPassword) => {
    const response = await axiosInstance.post(endpoints.admin.resetMadrasaPassword(id), {
      newPassword,
    });
    return response.data;
  },

  impersonateMadrasa: async (id) => {
    const response = await axiosInstance.post(endpoints.admin.impersonateMadrasa(id));
    return response.data;
  },

  getPlans: async () => {
    const response = await axiosInstance.get(endpoints.admin.plans);
    return response.data;
  },

  getPlanOffer: async () => {
    const response = await axiosInstance.get(endpoints.admin.planOffer);
    return response.data;
  },

  updatePlanOffer: async (offerData) => {
    const response = await axiosInstance.put(endpoints.admin.planOffer, offerData);
    return response.data;
  },

  createPlan: async (planData) => {
    const response = await axiosInstance.post(endpoints.admin.plans, planData);
    return response.data;
  },

  updatePlan: async (id, planData) => {
    const response = await axiosInstance.put(`${endpoints.admin.plans}/${id}`, planData);
    return response.data;
  },

  deletePlan: async (id) => {
    const response = await axiosInstance.delete(`${endpoints.admin.plans}/${id}`);
    return response.data;
  },

  togglePlanStatus: async (id, isActive) => {
    const response = await axiosInstance.patch(endpoints.admin.togglePlanStatus(id), { isActive });
    return response.data;
  },

  getSmsRates: async () => {
    const response = await axiosInstance.get(endpoints.admin.smsRates);
    return response.data;
  },

  updateSmsRates: async (ratesData) => {
    const response = await axiosInstance.put(endpoints.admin.smsRates, ratesData);
    return response.data;
  },

  getSmsRecharges: async () => {
    const response = await axiosInstance.get(endpoints.admin.smsRecharges);
    return response.data;
  },

  processSmsRecharge: async (id, status) => {
    const response = await axiosInstance.put(`${endpoints.admin.smsRecharges}/${id}`, { status });
    return response.data;
  },

  getDemoRequests: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.demoRequests, { params });
    return response.data;
  },

  updateDemoRequestStatus: async (id, data) => {
    const response = await axiosInstance.patch(endpoints.admin.updateDemoRequestStatus(id), data);
    return response.data;
  },

  deleteDemoRequest: async (id) => {
    const response = await axiosInstance.delete(endpoints.admin.deleteDemoRequest(id));
    return response.data;
  },

  getDemoVideoSettings: async () => {
    const response = await axiosInstance.get(endpoints.admin.demoVideoSettings);
    return response.data;
  },

  updateDemoVideoSettings: async (data) => {
    const response = await axiosInstance.put(endpoints.admin.demoVideoSettings, data);
    return response.data;
  },

  // Tutorial Videos Management (Per Menu / Submenu)
  getPublicTutorialVideos: async (params = {}) => {
    try {
      const response = await axiosInstance.get(endpoints.admin.publicTutorialVideos, { params });
      return response.data;
    } catch (err) {
      // Fallback endpoint if available
      try {
        const fallbackRes = await axiosInstance.get('/tutorial-videos/v1/public', { params });
        return fallbackRes.data;
      } catch (fallbackErr) {
        throw err;
      }
    }
  },

  getAllTutorialVideos: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.tutorialVideos, { params });
    return response.data;
  },

  saveTutorialVideo: async (data) => {
    const response = await axiosInstance.post(endpoints.admin.tutorialVideos, data);
    return response.data;
  },

  updateTutorialVideo: async (id, data) => {
    const response = await axiosInstance.put(endpoints.admin.tutorialVideoById(id), data);
    return response.data;
  },

  toggleTutorialVideoPublish: async (id) => {
    const response = await axiosInstance.patch(endpoints.admin.updateTutorialVideoStatus(id));
    return response.data;
  },

  deleteTutorialVideo: async (id) => {
    const response = await axiosInstance.delete(endpoints.admin.deleteTutorialVideo(id));
    return response.data;
  },

  // Video Reviews Management
  getAllReviews: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.reviews, { params });
    return response.data;
  },

  getReviewById: async (id) => {
    const response = await axiosInstance.get(endpoints.admin.reviewById(id));
    return response.data;
  },

  createReview: async (data) => {
    const response = await axiosInstance.post(endpoints.admin.reviews, data);
    return response.data;
  },

  updateReview: async (id, data) => {
    const response = await axiosInstance.put(endpoints.admin.reviewById(id), data);
    return response.data;
  },

  toggleReviewStatus: async (id, isActive) => {
    const response = await axiosInstance.patch(endpoints.admin.updateReviewStatus(id), { isActive });
    return response.data;
  },

  deleteReview: async (id) => {
    const response = await axiosInstance.delete(endpoints.admin.deleteReview(id));
    return response.data;
  },

  // Contact Messages Management
  getContactMessages: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.contactMessages, { params });
    return response.data;
  },

  updateContactMessageStatus: async (id, data) => {
    const response = await axiosInstance.patch(endpoints.admin.updateContactMessageStatus(id), data);
    return response.data;
  },

  deleteContactMessage: async (id) => {
    const response = await axiosInstance.delete(endpoints.admin.deleteContactMessage(id));
    return response.data;
  },

  // Additional Services & Products Management
  getAllAdditionalServices: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.admin.additionalServices, { params });
    return response.data;
  },

  getAdditionalServiceById: async (id) => {
    const response = await axiosInstance.get(endpoints.admin.additionalServiceById(id));
    return response.data;
  },

  createAdditionalService: async (data) => {
    const response = await axiosInstance.post(endpoints.admin.additionalServices, data);
    return response.data;
  },

  updateAdditionalService: async (id, data) => {
    const response = await axiosInstance.put(endpoints.admin.additionalServiceById(id), data);
    return response.data;
  },

  toggleAdditionalServiceStatus: async (id, isActive) => {
    const response = await axiosInstance.patch(endpoints.admin.updateAdditionalServiceStatus(id), { isActive });
    return response.data;
  },

  deleteAdditionalService: async (id) => {
    const response = await axiosInstance.delete(endpoints.admin.deleteAdditionalService(id));
    return response.data;
  }
};

export default adminService;
