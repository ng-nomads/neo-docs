/** One HTTP mock of an example: a ```json mock="GET /api/users" delay=600 status=500``` block. */
export interface ExampleMock {
  method: string;
  url: string;
  body?: unknown;
  delay?: number;
  status?: number;
  file?: string;
}
