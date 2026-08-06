/* eslint-disable */
// @ts-ignore
import request from '@/http/vue-query';
import { CustomRequestOptions_ } from '@/http/types';

import * as API from './types';


export function listAllUsingGet({
  options,
}: {
  options?: CustomRequestOptions_;
}) {
  return request<API.ListAllUsingGetResponse>('/user/listAll', {
    method: 'GET',
    ...(options || {}),
  });
}
