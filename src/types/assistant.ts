export interface AssistantFileMeta {
  name: string;
  size: number;
  type: string;
  width?: number;
  height?: number;
  pageCount?: number;
}

export interface AssistantRequestBody {
  message: string;
  files: AssistantFileMeta[];
}

export interface CompressToTargetArgs {
  targetKB: number;
  outputFormat?: 'webp' | 'jpeg';
}

export interface CompressPdfToTargetArgs {
  targetKB: number;
}

export interface BulkCompressArgs {
  targetFormat?: 'auto' | 'webp' | 'jpeg' | 'png';
  optProfile?: 'max_savings' | 'visually_lossless';
}

export interface ConvertFormatArgs {
  targetFormat: 'webp' | 'jpeg' | 'png';
}

export interface ResizeImageArgs {
  width?: number;
  height?: number;
  maintainAspect?: boolean;
}

export interface RemoveBlankPagesArgs {
  threshold?: number;
}

export type AssistantToolName =
  | 'compress_to_target'
  | 'compress_pdf_to_target'
  | 'bulk_compress'
  | 'convert_format'
  | 'resize_image'
  | 'remove_blank_pages';

export const ASSISTANT_TOOL_NAMES: readonly AssistantToolName[] = [
  'compress_to_target',
  'compress_pdf_to_target',
  'bulk_compress',
  'convert_format',
  'resize_image',
  'remove_blank_pages',
] as const;

export type AssistantResponse =
  | {
      type: 'function_call';
      tool: AssistantToolName;
      args: Record<string, unknown>;
      text?: string;
    }
  | {
      type: 'text';
      text: string;
    };

export interface AssistantErrorResponse {
  error: string;
  code?: string;
  retryAfter?: number;
}

export type AssistantApiPayload = AssistantResponse | AssistantErrorResponse;

export function isAssistantToolName(value: unknown): value is AssistantToolName {
  return (
    typeof value === 'string' &&
    (ASSISTANT_TOOL_NAMES as readonly string[]).includes(value)
  );
}
