import axiosInstance from "../api/axiosInstance";
import endpoints from "../api/endpoints";

const guardianService = {
  getProfile: async () => {
    const res = await axiosInstance.get(endpoints.guardian.profile);
    return res.data;
  },

  updateProfile: async (payload) => {
    const res = await axiosInstance.put(endpoints.guardian.profile, payload);
    return res.data;
  },

  changePassword: async (payload) => {
    const res = await axiosInstance.put(endpoints.guardian.changePassword, payload);
    return res.data;
  },

  getOverview: async (studentId) => {
    const res = await axiosInstance.get(endpoints.guardian.overview, {
      params: studentId ? { student_id: studentId } : {},
    });
    return res.data;
  },

  getSubjects: async (studentId) => {
    const res = await axiosInstance.get(endpoints.guardian.subjects, {
      params: studentId ? { student_id: studentId } : {},
    });
    return res.data;
  },

  getRoutine: async (studentId) => {
    const res = await axiosInstance.get(endpoints.guardian.routine, {
      params: studentId ? { student_id: studentId } : {},
    });
    return res.data;
  },

  getHomework: async ({ studentId, status = "all", search = "", page = 1, limit = 10 } = {}) => {
    const res = await axiosInstance.get(endpoints.guardian.homework, {
      params: {
        ...(studentId ? { student_id: studentId } : {}),
        ...(status && status !== "all" ? { status } : {}),
        ...(search ? { search } : {}),
        page,
        limit,
      },
    });
    return res.data;
  },

  getExamSchedule: async (arg = {}) => {
    const params =
      typeof arg === "string"
        ? { student_id: arg }
        : {
            ...(arg.studentId ? { student_id: arg.studentId } : {}),
            ...(arg.examId && arg.examId !== "all" ? { exam_id: arg.examId } : {}),
            page: arg.page || 1,
            limit: arg.limit || 50,
          };
    const res = await axiosInstance.get(endpoints.guardian.examSchedule, { params });
    return res.data;
  },

  getExamResults: async (studentId, examId = "all") => {
    const res = await axiosInstance.get(endpoints.guardian.examResults, {
      params: {
        ...(studentId ? { student_id: studentId } : {}),
        ...(examId && examId !== "all" ? { exam_id: examId } : {}),
      },
    });
    return res.data;
  },

  getAttendance: async (studentId, month) => {
    const res = await axiosInstance.get(endpoints.guardian.attendance, {
      params: {
        ...(studentId ? { student_id: studentId } : {}),
        ...(month ? { month } : {}),
      },
    });
    return res.data;
  },

  getFees: async (arg = {}) => {
    const params =
      typeof arg === "string"
        ? { student_id: arg, page: 1, limit: 50 }
        : {
            student_id: arg.studentId || "all",
            status: arg.status || "all",
            category: arg.category || "all",
            page: arg.page || 1,
            limit: arg.limit || 15,
          };
    const res = await axiosInstance.get(endpoints.guardian.fees, { params });
    return res.data;
  },

  getPayments: async ({ studentId = "all", search = "", page = 1, limit = 15 } = {}) => {
    const res = await axiosInstance.get(endpoints.guardian.payments, {
      params: {
        student_id: studentId,
        ...(search ? { search } : {}),
        page,
        limit,
      },
    });
    return res.data;
  },

  getServices: async (studentId, month) => {
    const res = await axiosInstance.get(endpoints.guardian.services, {
      params: {
        ...(studentId ? { student_id: studentId } : {}),
        ...(month ? { month } : {}),
      },
    });
    return res.data;
  },

  getLeaveApplications: async (arg = {}) => {
    const params =
      typeof arg === "string"
        ? { student_id: arg, page: 1, limit: 50 }
        : {
            student_id: arg.studentId || "all",
            status: arg.status || "all",
            page: arg.page || 1,
            limit: arg.limit || 15,
          };
    const res = await axiosInstance.get(endpoints.guardian.leaveApplications, { params });
    return res.data;
  },

  createLeaveApplication: async (payload) => {
    const res = await axiosInstance.post(endpoints.guardian.leaveApplications, payload);
    return res.data;
  },

  deleteLeaveApplication: async (id) => {
    const res = await axiosInstance.delete(endpoints.guardian.deleteLeaveApplication(id));
    return res.data;
  },

  getNotices: async ({ kind = "all", priority = "all", page = 1, limit = 15 } = {}) => {
    const res = await axiosInstance.get(endpoints.guardian.notices, {
      params: { kind, priority, page, limit },
    });
    return res.data;
  },

  getCommunication: async (arg = {}) => {
    const params =
      typeof arg === "string"
        ? { student_id: arg, page: 1, limit: 20 }
        : {
            ...(arg.studentId ? { student_id: arg.studentId } : {}),
            ...(arg.filterStudentId && arg.filterStudentId !== "all"
              ? { filter_student_id: arg.filterStudentId }
              : {}),
            page: arg.page || 1,
            limit: arg.limit || 15,
          };
    const res = await axiosInstance.get(endpoints.guardian.communication, { params });
    return res.data;
  },

  sendMessage: async (payload) => {
    const res = await axiosInstance.post(endpoints.guardian.communication, payload);
    return res.data;
  },
};

export default guardianService;
