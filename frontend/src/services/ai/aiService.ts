import axios from "axios";
import { BACKEND_API_URL } from "../../config/api";

const backendApi = axios.create({
  baseURL: BACKEND_API_URL,
});

// Attach JWT token to authenticated backend requests
backendApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// PDF operations

export const uploadDocument = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await backendApi.post("/ai/upload", formData);
  return response.data;
};

export const getDocuments = async (signal?: AbortSignal) => {
  const response = await backendApi.get("/ai/documents", { signal });
  return response.data;
};

export const deleteDocument = async (documentId: string) => {
  const response = await backendApi.delete(`/ai/documents/${documentId}`);
  return response.data;
};

// Conversation operations

export const createConversation = async (
  scope: { documentId: string } | { courseId: string },
  title = "New Chat"
) => {
  const response = await backendApi.post("/conversations", {
    ...scope,
    title,
  });

  return response.data;
};

export const getConversations = async () => {
  const response = await backendApi.get("/conversations");
  return response.data;
};

export const getConversationById = async (conversationId: string) => {
  const response = await backendApi.get(
    `/conversations/${conversationId}`
  );

  return response.data;
};

export const sendConversationMessage = async (
  conversationId: string,
  question: string
) => {
  const response = await backendApi.post(
    `/conversations/${conversationId}/messages`,
    { question }
  );

  return response.data;
};

export const deleteConversation = async (conversationId: string) => {
  const response = await backendApi.delete(
    `/conversations/${conversationId}`
  );

  return response.data;
};
