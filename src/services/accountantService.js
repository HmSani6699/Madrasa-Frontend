import axiosInstance from '../api/axiosInstance';
import endpoints from '../api/endpoints';

const accountantService = {
  // ---- Fees & Tuition ----
  getFeeOverview: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.feeOverview, { params });
    return response.data;
  },

  lookupFeeStudents: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.feeStudentsLookup, { params });
    return response.data;
  },

  getFeeTransactions: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.feeTransactions, { params });
    return response.data;
  },

  getFeeTransactionDetail: async (id) => {
    const response = await axiosInstance.get(endpoints.accountant.feeTransactionById(id));
    return response.data;
  },

  getDueFees: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.feeDues, { params });
    return response.data;
  },

  exportFeesCsv: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.feeExport, {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  collectFee: async (feeData) => {
    const response = await axiosInstance.post(endpoints.accountant.collectFee, feeData);
    return response.data;
  },

  getPendingFees: async (studentId) => {
    const response = await axiosInstance.get(endpoints.accountant.getPendingFees(studentId));
    return response.data;
  },

  generateFees: async (data) => {
    const response = await axiosInstance.post(endpoints.accountant.generateFees, data);
    return response.data;
  },

  getStudentFeeHistory: async (studentId) => {
    const response = await axiosInstance.get(`/fee-management/v1/student-history/${studentId}`);
    return response.data;
  },

  voidTransaction: async (transactionId, reason = '') => {
    const response = await axiosInstance.post(`/fee-management/v1/void-transaction/${transactionId}`, { reason });
    return response.data;
  },

  // ---- Fee Types / Heads / Setups ----
  getFeeTypes: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.feeTypes, { params });
    return response.data;
  },
  createFeeType: async (data) => {
    const response = await axiosInstance.post(endpoints.accountant.feeTypes, data);
    return response.data;
  },
  updateFeeType: async (id, data) => {
    const response = await axiosInstance.put(`${endpoints.accountant.feeTypes}/${id}`, data);
    return response.data;
  },
  deleteFeeType: async (id) => {
    const response = await axiosInstance.delete(`${endpoints.accountant.feeTypes}/${id}`);
    return response.data;
  },

  getFeeHeads: async () => {
    const response = await axiosInstance.get(endpoints.accountant.feeHeads);
    return response.data;
  },
  createFeeHead: async (data) => {
    const response = await axiosInstance.post(endpoints.accountant.feeHeads, data);
    return response.data;
  },
  updateFeeHead: async (id, data) => {
    const response = await axiosInstance.put(`${endpoints.accountant.feeHeads}/${id}`, data);
    return response.data;
  },
  deleteFeeHead: async (id) => {
    const response = await axiosInstance.delete(`${endpoints.accountant.feeHeads}/${id}`);
    return response.data;
  },
  getFeeSetups: async (headId) => {
    const response = await axiosInstance.get(`${endpoints.accountant.feeSetups}/${headId}`);
    return response.data;
  },
  bulkUpdateFeeSetups: async (data) => {
    const response = await axiosInstance.post(`${endpoints.accountant.feeSetups}/bulk`, data);
    return response.data;
  },

  // ---- Accounts / Wallets ----
  getAccounts: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.getAccounts, { params });
    return response.data;
  },
  createAccount: async (data) => {
    const response = await axiosInstance.post(endpoints.accountant.getAccounts, data);
    return response.data;
  },
  updateAccount: async (id, data) => {
    const response = await axiosInstance.put(endpoints.accountant.accountById(id), data);
    return response.data;
  },
  deleteAccount: async (id) => {
    const response = await axiosInstance.delete(endpoints.accountant.accountById(id));
    return response.data;
  },

  // ---- Donations (Server-Side Paginated & Aggregated) ----
  getDonations: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.donations, { params });
    return response.data;
  },
  addDonation: async (donationData) => {
    const response = await axiosInstance.post(endpoints.accountant.donations, donationData);
    return response.data;
  },
  updateDonation: async (id, donationData) => {
    const response = await axiosInstance.put(endpoints.accountant.donationById(id), donationData);
    return response.data;
  },
  deleteDonation: async (id) => {
    const response = await axiosInstance.delete(endpoints.accountant.donationById(id));
    return response.data;
  },
  getDonationCategories: async () => {
    const response = await axiosInstance.get(endpoints.accountant.donationCategories);
    return response.data;
  },
  addDonationCategory: async (data) => {
    const response = await axiosInstance.post(endpoints.accountant.donationCategories, data);
    return response.data;
  },
  deleteDonationCategory: async (id) => {
    const response = await axiosInstance.delete(endpoints.accountant.donationCategoryById(id));
    return response.data;
  },
  exportDonationsCsv: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.donationExport, {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  // ---- Income & Expense Ledger (Server-Side Paginated & Aggregated) ----
  getLedgerEntries: async (paramsOrMode = {}) => {
    const params = typeof paramsOrMode === 'string' ? { mode: paramsOrMode } : paramsOrMode;
    const response = await axiosInstance.get(endpoints.accountant.ledgerEntries, { params });
    return response.data;
  },
  createLedgerEntry: async (data) => {
    const response = await axiosInstance.post(endpoints.accountant.ledgerEntries, data);
    return response.data;
  },
  updateLedgerEntry: async (id, data) => {
    const response = await axiosInstance.put(endpoints.accountant.ledgerEntryById(id), data);
    return response.data;
  },
  deleteLedgerEntry: async (id) => {
    const response = await axiosInstance.delete(endpoints.accountant.ledgerEntryById(id));
    return response.data;
  },
  getLedgerCategories: async (mode) => {
    const response = await axiosInstance.get(endpoints.accountant.ledgerCategories, {
      params: mode ? { mode } : {},
    });
    return response.data;
  },
  addLedgerCategory: async (data) => {
    const response = await axiosInstance.post(endpoints.accountant.ledgerCategories, data);
    return response.data;
  },
  deleteLedgerCategory: async (id, mode) => {
    const response = await axiosInstance.delete(endpoints.accountant.ledgerCategoryById(id), {
      params: { mode },
    });
    return response.data;
  },
  exportLedgerCsv: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.ledgerExport, {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  // ---- Common Helpers ----
  getStudents: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.teacher.students, { params });
    return response.data;
  },
  processSalary: async (salaryData) => {
    const response = await axiosInstance.post(endpoints.accountant.salaryProcess, salaryData);
    return response.data;
  },
  getClasses: async () => {
    const response = await axiosInstance.get(endpoints.common.classes);
    return response.data;
  },
  getSections: async (params = {}) => {
    const response = await axiosInstance.get('/v1/sections', { params });
    return response.data;
  },

  // ---- Accounting Reports (100% Server-Side Filtered, Aggregated & Paginated) ----
  getFeeCollectionReport: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.reports.feeCollections, { ...config, params });
    return response.data;
  },
  getDueFeesReport: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.reports.dueFees, { ...config, params });
    return response.data;
  },
  getSalaryReport: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.reports.salaries, { ...config, params });
    return response.data;
  },
  getDonationReport: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.reports.donations, { ...config, params });
    return response.data;
  },
  getIncomeExpenseReport: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.reports.incomeExpense, { ...config, params });
    return response.data;
  },
  getAccountsLedgerReport: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.reports.accountsLedger, { ...config, params });
    return response.data;
  },
  getBoardingTransportReport: async (params = {}, config = {}) => {
    const response = await axiosInstance.get(endpoints.accountant.reports.boardingTransport, { ...config, params });
    return response.data;
  },
};

export default accountantService;
