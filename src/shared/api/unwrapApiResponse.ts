/**
 * Unwraps the standard backend ApiResponse<T> envelope while preserving
 * endpoints that intentionally return their DTO directly.
 */
export interface ApiResponseEnvelope<T> {
    success: boolean
    message?: string
    data: T
    timestamp?: number
}

export const unwrapApiResponse = <T>(payload: T | ApiResponseEnvelope<T>): T => {
    if (
        payload !== null &&
        typeof payload === 'object' &&
        'success' in payload &&
        (payload as ApiResponseEnvelope<T>).success === true &&
        'data' in payload
    ) {
        return (payload as ApiResponseEnvelope<T>).data
    }

    return payload as T
}
