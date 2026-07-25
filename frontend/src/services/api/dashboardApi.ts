import client from"./axiosClient";import type{DashboardDto}from"../../types/api";export const dashboardApi={get:()=>client.get<DashboardDto>("/dashboard").then(r=>r.data)};
