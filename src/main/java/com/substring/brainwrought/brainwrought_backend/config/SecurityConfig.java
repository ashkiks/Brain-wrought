package com.substring.brainwrought.brainwrought_backend.config;


import com.substring.brainwrought.brainwrought_backend.entity.Role;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@RequiredArgsConstructor
public class SecurityConfig {
    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity httpSecurity

    ) {
        //customization
        httpSecurity.csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(
                        auth-> auth
                                .requestMatchers(
                                        "/api/v1/auth/**",
                                        "/api/auth/**",
                                        "/v3/api-docs/**",
                                        "/swagger-ui/**",
                                        "/swagger-ui.html"
                                ).permitAll()
                                .requestMatchers("/api/v1/admin/**").hasRole(Role.ADMIN.toString())
                                .requestMatchers("/api/v1").hasRole(Role.USER.toString())
                                .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)                .exceptionHandling(exception->
                        exception.authenticationEntryPoint(((request, response, authException) ->
                        {
                            response.sendError(HttpStatus.UNAUTHORIZED.value(),"Unauthorized");
                        })))
        ;
      return httpSecurity.build();
    }









    @Bean
     public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
     }


     @Bean
     public AuthenticationManager authenticationManager(
             AuthenticationConfiguration configuration
     ) {
        return configuration.getAuthenticationManager();
     }

}
