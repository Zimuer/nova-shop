package com.nova.shop.common;

import org.slf4j.MDC;

/** 每个请求一个 request_id，写入 MDC 与响应信封，便于全链路排障。 */
public final class RequestContext {
    private RequestContext() {}

    public static final String KEY = "request_id";

    public static String get() {
        String id = MDC.get(KEY);
        return id != null ? id : ("req_" + randomHex(16));
    }

    public static void set(String id) {
        MDC.put(KEY, id);
    }

    public static void clear() {
        MDC.remove(KEY);
    }

    public static String newId() {
        return "req_" + randomHex(16);
    }

    private static String randomHex(int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) sb.append(Integer.toHexString((int) (Math.random() * 16)));
        return sb.toString();
    }
}
