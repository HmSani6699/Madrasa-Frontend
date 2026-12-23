import axiosInstance from '../api/axiosInstance';
import endpoints from '../api/endpoints';

const libraryService = {
  getStats: async () => {
    const response = await axiosInstance.get(endpoints.library.stats);
    return response.data;
  },

  getCategories: async () => {
    const response = await axiosInstance.get(endpoints.library.categories);
    return response.data;
  },

  getBooks: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.library.books, { params });
    return response.data;
  },

  getBookById: async (id) => {
    const response = await axiosInstance.get(endpoints.library.bookById(id));
    return response.data;
  },

  createBook: async (payload) => {
    const response = await axiosInstance.post(endpoints.library.books, payload);
    return response.data;
  },

  updateBook: async (id, payload) => {
    const response = await axiosInstance.put(endpoints.library.bookById(id), payload);
    return response.data;
  },

  deleteBook: async (id) => {
    const response = await axiosInstance.delete(endpoints.library.bookById(id));
    return response.data;
  },

  getIssues: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.library.issues, { params });
    return response.data;
  },

  searchBorrowers: async (params = {}) => {
    const response = await axiosInstance.get(endpoints.library.borrowers, { params });
    return response.data;
  },

  issueBook: async (payload) => {
    const response = await axiosInstance.post(endpoints.library.issueBook, payload);
    return response.data;
  },

  returnBook: async (id, payload = {}) => {
    const response = await axiosInstance.post(endpoints.library.returnBook(id), payload);
    return response.data;
  },

  renewBook: async (id, payload = {}) => {
    const response = await axiosInstance.post(endpoints.library.renewBook(id), payload);
    return response.data;
  },
};

export default libraryService;
