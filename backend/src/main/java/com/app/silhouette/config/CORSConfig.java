package com.app.silhouette.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CORSConfig implements WebMvcConfigurer {

   // 허용할 프론트 주소 (REST·WebSocket 공통)
   // 로컬 Vite + 같은 네트워크 팀원 PC + Firebase Hosting 배포 주소
	public static final String DEFAULT_ALLOWED_ORIGINS =
			   "http://localhost:5173,http://127.0.0.1:5173,http://10.*:5173,http://192.168.*:5173,"
					   + "https://silhouette-d020d.web.app,https://silhouette-d020d.firebaseapp.com,"
					   + "https://silhouette.love";

   private final String[] allowedOrigins;

   public CORSConfig(@Value("${app.cors.allowed-origins:" + DEFAULT_ALLOWED_ORIGINS + "}") String[] allowedOrigins) {
      this.allowedOrigins = allowedOrigins;
   }

   public String[] getAllowedOrigins() {
      return allowedOrigins;
   }

   @Override
   public void addCorsMappings(CorsRegistry registry) {
      registry.addMapping("/**")
         .allowedOriginPatterns(allowedOrigins)
         .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH")
         .allowedHeaders("*")
         .exposedHeaders("X-Account-Status")
         .allowCredentials(true);
   }
}