/* eslint-disable */
// @ts-ignore
import request from '@/http/vue-query';
import { CustomRequestOptions_ } from '@/http/types';

import * as API from './types';


export function infoUsingGet({ options }: { options?: CustomRequestOptions_ }) {
  return request<API.InfoUsingGetResponse>('/user/info', {
    method: 'GET',
    ...(options || {}),
  });
}
