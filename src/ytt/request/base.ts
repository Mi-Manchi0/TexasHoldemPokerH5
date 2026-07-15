import { RequestBodyType, type RequestFunctionParams } from '@bfr/ytt'
import type { AxiosRequestConfig } from 'axios'
import type { HttpClient, HttpRequestOptions } from '@/utils/http'

export interface RequestOptions extends HttpRequestOptions {
  server?: 'prod' | 'dev' | 'mock'
}

type RequestClient = Pick<HttpClient, 'request'>

const jsonContentType = 'application/json; charset=UTF-8'
const formContentType = 'application/x-www-form-urlencoded; charset=UTF-8'

const hasHeader = (headers: AxiosRequestConfig['headers'], headerName: string) => {
  if (!headers) return false

  return Object.keys(headers).some(
    (key) => key.toLowerCase() === headerName.toLowerCase(),
  )
}

const withContentType = (
  headers: AxiosRequestConfig['headers'],
  contentType: string,
) => {
  if (hasHeader(headers, 'Content-Type')) return headers

  return {
    ...headers,
    'Content-Type': contentType,
  }
}

const getRequestData = (payload: RequestFunctionParams) => {
  if (payload.hasFileData || payload.requestBodyType === RequestBodyType.file) {
    return payload.getFormData()
  }

  if (
    payload.requestBodyType === RequestBodyType.form ||
    payload.requestBodyType === RequestBodyType.json ||
    payload.requestBodyType === RequestBodyType.raw ||
    payload.requestBodyType === RequestBodyType.text
  ) {
    return payload.data
  }

  return undefined
}

const getRequestParams = (payload: RequestFunctionParams) => {
  if (payload.requestBodyType !== RequestBodyType.query) return undefined
  if (!payload.data || Object.keys(payload.data).length === 0) return undefined

  return payload.data
}

const getRequestHeaders = (payload: RequestFunctionParams) => {
  const headers: AxiosRequestConfig['headers'] = {
    ...payload.requestHeaders,
  }

  if (payload.hasFileData || payload.requestBodyType === RequestBodyType.file) {
    return headers
  }

  if (payload.requestBodyType === RequestBodyType.form) {
    return withContentType(headers, formContentType)
  }

  if (
    payload.requestBodyType === RequestBodyType.json ||
    payload.requestBodyType === RequestBodyType.raw ||
    payload.requestBodyType === RequestBodyType.text
  ) {
    return withContentType(headers, jsonContentType)
  }

  return headers
}

const getRequestMethod = (payload: RequestFunctionParams) =>
  String(payload.method || 'GET').toUpperCase()

export const createRequestClient =
  (client: RequestClient) =>
  <TResponseData>(
    payload: RequestFunctionParams,
    options: RequestOptions = { server: 'prod' },
  ): Promise<TResponseData> => {
    const fetchOptions: AxiosRequestConfig = {
      data: getRequestData(payload),
      headers: getRequestHeaders(payload),
      method: getRequestMethod(payload),
      params: getRequestParams(payload),
      url: payload.path,
    }

    return client.request<TResponseData>(fetchOptions, options)
  }
