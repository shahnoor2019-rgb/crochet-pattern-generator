package com.noor.backend.library;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.MethodParameter;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

// Fills @Owner parameters from the OwnerResolver; a request without a valid owner is refused
@Configuration
@EnableConfigurationProperties(LibraryProperties.class)
public class LibraryWebConfig implements WebMvcConfigurer {

    private final ObjectProvider<OwnerResolver> owners; // looked up when needed

    public LibraryWebConfig(ObjectProvider<OwnerResolver> owners) {
        this.owners = owners;
    }

    @Override
    public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
        resolvers.add(new HandlerMethodArgumentResolver() {
            @Override
            public boolean supportsParameter(MethodParameter parameter) {
                return parameter.hasParameterAnnotation(Owner.class) && parameter.getParameterType() == String.class;
            }

            @Override
            public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mav, NativeWebRequest request,
                                          WebDataBinderFactory binders) {
                HttpServletRequest http = request.getNativeRequest(HttpServletRequest.class);
                return owners.getObject().resolve(http).orElseThrow(LibraryException::noOwner);
            }
        });
    }
}
