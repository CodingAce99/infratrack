package com.infratrack.infrastructure.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Swagger UI metadata. The documentation is served in dev and demo only (springdoc.* properties). */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI infratrackApi() {
        return new OpenAPI()
                .info(new Info().title("Infratrack API").version("v1")
                        .description("Log in with POST /api/v1/auth/login and paste the token in Authorize."))
                .components(new Components().addSecuritySchemes("bearer", new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList("bearer"));
    }
}
