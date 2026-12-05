# Production image for the Spring Boot backend.
# Build:  docker build -t crochet-backend ./backend
# Run:    docker run -p 8080:8080 -e DATABASE_URL=... -e DATABASE_USERNAME=... \
#           -e DATABASE_PASSWORD=... -e CORS_ALLOWED_ORIGINS=... crochet-backend

# ---- Build stage: compile and package the jar ----
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app

# Download dependencies first, so code changes don't re-download them
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline

COPY src/ src/
# Tests run in CI; they need Docker (Testcontainers), which isn't available here
RUN ./mvnw -B -q package -DskipTests \
    && cp target/backend-*.jar app.jar \
    && java -Djarmode=tools -jar app.jar extract --layers --launcher --destination extracted

# ---- Run stage: a small JRE image with only the app ----
FROM eclipse-temurin:21-jre
WORKDIR /app

# Don't run as root
RUN groupadd --system app && useradd --system --gid app app
USER app

# Copied layer by layer, so rebuilds that only change our code are small
COPY --from=build /app/extracted/dependencies/ ./
COPY --from=build /app/extracted/spring-boot-loader/ ./
COPY --from=build /app/extracted/snapshot-dependencies/ ./
COPY --from=build /app/extracted/application/ ./

# Hosts like Render set PORT; 8080 is the fallback
ENV PORT=8080
EXPOSE 8080

# Size the heap from the container's memory limit (free plans have about 512 MB)
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
