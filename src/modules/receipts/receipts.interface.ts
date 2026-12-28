export interface ReceiptDto {
  id: string;
  userId: string;
  candidateId: string | null;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  storagePath: string;
  merchantName: string | null;
  totalAmount: string | null;
  receiptDate: Date | null;
  metadata: unknown;
  createdAt: Date;
}

export interface UploadReceiptInput {
  merchantName?: string;
  totalAmount?: number | string;
  receiptDate?: Date | string;
  description?: string;
  externalId?: string;
}
