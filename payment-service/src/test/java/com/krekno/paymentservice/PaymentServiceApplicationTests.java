package com.krekno.paymentservice;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "spring.kafka.listener.auto-startup=false",
        "aes.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "iyzico.api-key=test-api-key",
        "iyzico.secret-key=test-secret-key",
        "iyzico.base-url=https://sandbox-api.iyzipay.com"
})
class PaymentServiceApplicationTests {

    @Test
    void contextLoads() {
    }

}
