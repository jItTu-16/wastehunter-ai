import client from"./axiosClient";import type{NotificationDto}from"../../types/api";export const notificationApi={list:()=>client.get<NotificationDto[]>("/notifications").then(r=>r.data)};
