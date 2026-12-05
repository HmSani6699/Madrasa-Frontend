import axiosInstance from '../api/axiosInstance';
import endpoints from '../api/endpoints';

const planService = {
  getPublicPlans: async () => {
    const response = await axiosInstance.get(endpoints.plans.publicList);
    return response.data;
  }
};

export default planService;
