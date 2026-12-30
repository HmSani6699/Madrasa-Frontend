import axiosInstance from '../api/axiosInstance';
import endpoints from '../api/endpoints';

/**
 * Clean, single-source Teacher Portal API Service.
 * Every call maps strictly to `/api/teacher/v1/*` backend endpoints.
 */
const teacherService = {
  getOverview: async () => {
    const { data } = await axiosInstance.get(endpoints.teacher.overview);
    return data;
  },

  getProfile: async () => {
    const { data } = await axiosInstance.get(endpoints.teacher.profile);
    return data;
  },

  updateProfile: async (payload) => {
    const { data } = await axiosInstance.put(endpoints.teacher.profile, payload);
    return data;
  },

  changePassword: async (payload) => {
    const { data } = await axiosInstance.put(endpoints.teacher.changePassword, payload);
    return data;
  },

  getClasses: async () => {
    const { data } = await axiosInstance.get(endpoints.teacher.classes);
    return data;
  },

  getSchedule: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.schedule, { params });
    return data;
  },

  getSubjects: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.subjects, { params });
    return data;
  },

  upsertSyllabus: async (payload) => {
    const { data } = await axiosInstance.put(endpoints.teacher.syllabus, payload);
    return data;
  },

  getAttendanceSheet: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.attendanceSheet, { params });
    return data;
  },

  saveAttendance: async (payload) => {
    const { data } = await axiosInstance.post(endpoints.teacher.saveAttendance, payload);
    return data;
  },

  getMonthlyAttendanceReport: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.monthlyAttendanceReport, { params });
    return data;
  },

  getDirectoryStudents: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.directoryStudents, { params });
    return data;
  },

  getStudentSummary: async (studentId) => {
    const { data } = await axiosInstance.get(endpoints.teacher.studentSummary(studentId));
    return data;
  },

  getHomework: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.homework, { params });
    return data;
  },

  createHomework: async (payload) => {
    const { data } = await axiosInstance.post(endpoints.teacher.homework, payload);
    return data;
  },

  updateHomework: async (id, payload) => {
    const { data } = await axiosInstance.put(endpoints.teacher.homeworkById(id), payload);
    return data;
  },

  deleteHomework: async (id) => {
    const { data } = await axiosInstance.delete(endpoints.teacher.homeworkById(id));
    return data;
  },

  getHomeworkEvaluation: async (id, params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.homeworkEvaluation(id), { params });
    return data;
  },

  saveHomeworkEvaluation: async (id, evaluations) => {
    const { data } = await axiosInstance.put(endpoints.teacher.homeworkEvaluation(id), { evaluations });
    return data;
  },

  getExamSchedule: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.examSchedule, { params });
    return data;
  },

  getGradebookMeta: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.gradebookMeta, { params });
    return data;
  },

  getGradebook: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.gradebook, { params });
    return data;
  },

  saveGradebook: async (payload) => {
    const { data } = await axiosInstance.post(endpoints.teacher.gradebookSave, payload);
    return data;
  },

  getPublishedResultsMeta: async () => {
    const { data } = await axiosInstance.get(endpoints.teacher.publishedResultsMeta);
    return data;
  },

  getPublishedResults: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.publishedResults, { params });
    return data;
  },

  getPublishedMarksheet: async (examId, studentId) => {
    const { data } = await axiosInstance.get(endpoints.teacher.publishedMarksheet(examId, studentId));
    return data;
  },

  getLeaveApplications: async (status = "all") => {
    const { data } = await axiosInstance.get(endpoints.teacher.leaveApplications, {
      params: { status },
    });
    return data;
  },

  updateLeaveStatus: async (id, payload) => {
    const { data } = await axiosInstance.patch(endpoints.teacher.updateLeaveStatus(id), payload);
    return data;
  },

  getMyLeaves: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.myLeaves, { params });
    return data;
  },

  createMyLeave: async (payload) => {
    const { data } = await axiosInstance.post(endpoints.teacher.myLeaves, payload);
    return data;
  },

  cancelMyLeave: async (id) => {
    const { data } = await axiosInstance.delete(endpoints.teacher.myLeaveById(id));
    return data;
  },

  getNotices: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.notices, { params });
    return data;
  },

  getMessages: async (params = {}) => {
    const { data } = await axiosInstance.get(endpoints.teacher.messages, { params });
    return data;
  },

  sendMessage: async (payload) => {
    const { data } = await axiosInstance.post(endpoints.teacher.messages, payload);
    return data;
  },

  markMessageRead: async (id) => {
    const { data } = await axiosInstance.patch(endpoints.teacher.markMessageRead(id));
    return data;
  },

  getSalary: async (paramsOrYear) => {
    const params =
      typeof paramsOrYear === "object" && paramsOrYear !== null
        ? paramsOrYear
        : paramsOrYear
          ? { year: paramsOrYear }
          : {};
    const { data } = await axiosInstance.get(endpoints.teacher.salary, { params });
    return data;
  },
};

export default teacherService;
