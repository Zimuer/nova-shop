# 后端镜像：基于已构建的 Spring Boot jar（构建前需在本地执行 mvn package）
# 构建命令在项目根目录执行： docker build -f deploy/backend.Dockerfile -t nova-backend .
FROM eclipse-temurin:17-jre

ENV TZ=Asia/Shanghai \
    JAVA_OPTS="-Xms256m -Xmx640m -Djava.security.egd=file:/dev/./urandom"

WORKDIR /app

COPY backend/target/nova-shop-backend-0.1.0.jar /app/app.jar

# 上传目录由 compose 以 volume 挂载；此处建默认空目录防止权限问题
RUN mkdir -p /app/uploads/tickets /app/uploads/images

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
