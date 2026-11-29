export type Message = {
  id: number;
  firstname: string;
  content: string;
  createdAt: string;
};

export type MessagesResponse = {
  messages: Message[];
  page: number;
  limit: number;
  total: number;
};
