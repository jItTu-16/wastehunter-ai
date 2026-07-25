import client from"./axiosClient";import type{EmailDetailDto,EmailDto,SimulatedReplyDto}from"../../types/api";
export const emailApi={list:()=>client.get<EmailDto[]>("/emails").then(r=>r.data),detail:(id:number)=>client.get<EmailDetailDto>(`/emails/${id}`).then(r=>r.data),simulateReply:(id:number,data:SimulatedReplyDto)=>client.post<EmailDto>(`/emails/${id}/simulate-reply`,data).then(r=>r.data)};
