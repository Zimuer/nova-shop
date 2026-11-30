#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Nova 数字商城 · 一键部署脚本（在本机执行）

流程：
  1) 使用本地已有的后端 jar（backend/target/*.jar；默认不调用 mvn，只在 --build-jar 时重新打包）
  2) 将项目源码打包为 tar.gz（排除 node_modules/.git 等）
  3) 通过 SFTP 上传到服务器
  4) 远端解压、准备 .env 与历史上传图片
  5) 首次部署可加 --init-db：先启动 postgres 并按顺序执行 sql/ 下建表/迁移/种子脚本
  6) 执行 docker compose up -d --build，构建并启动全部服务
  7) 健康检查并输出访问地址

用法：
  VM_PASS=xxx python deploy/deploy.py
  首次部署（含建库）：python deploy/deploy.py --password xxx --init-db
  需要重新打 jar 时：python deploy/deploy.py --password xxx --build-jar
"""
import argparse
import os
import sys
import time
import tarfile

try:
    import paramiko
except ImportError:
    sys.exit("需要 paramiko：pip install paramiko")

# ---------------- 配置（可用命令行覆盖） ----------------
VM_HOST = "111.229.195.177"
VM_USER = "root"
REMOTE_DIR = "/opt/nova-shop"          # 虚拟机上的项目部署目录
LOCAL_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARBALL_NAME = "nova-shop-src.tar.gz"
LOCAL_TAR = os.path.join(LOCAL_ROOT, TARBALL_NAME)


def run_local(cmd):
    print(f"\n[本地] {cmd}")
    rc = os.system(cmd)
    if rc != 0:
        sys.exit(f"本地命令失败（exit={rc}）：{cmd}")


def make_tarball():
    """打包项目源码（Python tarfile，跨平台），排除大体积/无关目录，保留后端 jar 与 deploy 配置。"""
    print("\n[本地] 打包项目源码 ...")
    skip_names = {".git", ".workbuddy", "node_modules", "dist", "uploads", ".vite", TARBALL_NAME}
    skip_dirs = {
        os.path.join("backend", "target", "classes"),
        os.path.join("backend", "target", "maven-status"),
        os.path.join("backend", "target", "generated-sources"),
        os.path.join("backend", "target", "generated-test-sources"),
        os.path.join("backend", "target", "surefire-reports"),
        "deploy/uploads",
    }

    def ignored(path):
        rel = os.path.relpath(path, LOCAL_ROOT).replace("\\", "/")
        for d in skip_dirs:
            dn = d.replace("\\", "/")
            if rel == dn or rel.startswith(dn + "/"):
                return True
        return False

    count = 0
    with tarfile.open(LOCAL_TAR, "w:gz") as tar:
        for root, dirs, files in os.walk(LOCAL_ROOT):
            dirs[:] = [d for d in dirs if d not in skip_names and not ignored(os.path.join(root, d))]
            for f in files:
                if f in skip_names:
                    continue
                fp = os.path.join(root, f)
                if ignored(fp):
                    continue
                tar.add(fp, arcname=os.path.relpath(fp, LOCAL_ROOT))
                count += 1
    print(f"  打包完成：{LOCAL_TAR}（{count} 个文件，{os.path.getsize(LOCAL_TAR)} bytes）")


def ssh_connect(password):
    c = paramiko.SSHClient()
    c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    c.connect(VM_HOST, username=VM_USER, password=password, timeout=30)
    return c


def exec_remote(c, cmd, timeout=600, quiet=False):
    if not quiet:
        print(f"\n[远端] {cmd}")
    stdin, stdout, stderr = c.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode("utf-8", "replace")
    err = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    if not quiet:
        if out.strip():
            print(out.rstrip())
        if err.strip():
            print("[stderr]", err.rstrip())
    if code != 0:
        raise RuntimeError(f"远端命令失败（exit={code}）：{cmd}\n{err}")
    return out


def upload(c, local, remote):
    print(f"\n[上传] {local} -> {remote}")
    sftp = c.open_sftp()
    sftp.put(local, remote)
    sftp.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--password", default=os.environ.get("VM_PASS", ""), help="服务器 root 密码（或设 VM_PASS 环境变量）")
    ap.add_argument("--build-jar", action="store_true", help="本机重新 mvn 打包 jar（默认直接用 backend/target 现有 jar，无需 mvn）")
    ap.add_argument("--init-db", action="store_true", help="首次部署：启动 postgres 并按顺序执行 sql/ 建表/迁移/种子脚本")
    ap.add_argument("--no-upload-imgs", action="store_true", help="不迁移本地历史上传图片")
    args = ap.parse_args()

    if not args.password:
        sys.exit("请通过 --password 或环境变量 VM_PASS 提供虚拟机密码")

    # 1) 本地后端 jar（默认使用已有 jar，不需要 mvn）
    jar_path = os.path.join(LOCAL_ROOT, "backend", "target", "nova-shop-backend-0.1.0.jar")
    if args.build_jar:
        run_local('mvn -f "%s/backend/pom.xml" -q -DskipTests package' % LOCAL_ROOT)
    elif not os.path.isfile(jar_path):
        sys.exit("未找到后端 jar：%s。请在有 JDK17+Maven 的机器执行 mvn package 后重试，或加 --build-jar。" % jar_path)
    else:
        print("[本地] 使用已有 jar（未调用 mvn）：%s" % jar_path)

    # 2) 打包
    make_tarball()

    # 3) 连接 + 上传
    c = ssh_connect(args.password)
    try:
        exec_remote(c, "mkdir -p %s" % REMOTE_DIR, quiet=True)
        upload(c, LOCAL_TAR, "%s/%s" % (REMOTE_DIR, TARBALL_NAME))

        # 4) 解压
        exec_remote(c,
                    "cd %s && tar xzf %s && echo '[远端] 解压完成'" % (REMOTE_DIR, TARBALL_NAME),
                    timeout=120)

        # 5) 准备 .env（若不存在则从示例复制）
        exec_remote(c,
                    "cd %s/deploy && [ -f .env ] || cp .env.example .env && echo '[远端] .env 就绪'" % REMOTE_DIR,
                    timeout=30)

        # 6) 首次部署：启动 postgres 并按固定顺序执行建表/迁移/种子脚本（脚本均幂等）
        if args.init_db:
            print("\n[数据库] 首次初始化 nova_shop ...")
            exec_remote(c,
                        "cd %s/deploy && docker compose --env-file .env up -d postgres" % REMOTE_DIR,
                        timeout=600)
            exec_remote(c,
                        "for i in $(seq 1 60); do "
                        "docker exec nova-postgres pg_isready -U root -d nova_shop >/dev/null 2>&1 && "
                        "echo 'postgres 已就绪' && break; sleep 2; done",
                        timeout=180)
            # 全新库顺序：yy9 的 offer_variants 种子依赖 seed-data 中的商品，
            # 因此 seed-data 必须先于 yy9；文档里 seed 放最后是历史增量演进顺序。
            sql_order = [
                "schema.sql",
                "migration-display-fields.sql",
                "migration-add-activation-mode.sql",
                "migration-auth-payment.sql",
                "seed-data.sql",
                "migration-yy9-features.sql",
                "migration-tokyo-products.sql",
                "migration-display-fields.sql",
                "migration-ticket-replies.sql",
            ]
            for sql in sql_order:
                exec_remote(c,
                            "cd %s && docker exec -i nova-postgres psql -U root -d nova_shop "
                            "-v ON_ERROR_STOP=1 -f - < sql/%s && echo '[DB OK] %s'" % (REMOTE_DIR, sql, sql),
                            timeout=300)

        # 7) 迁移历史上传图片
        if not args.no_upload_imgs and os.path.isdir(os.path.join(LOCAL_ROOT, "uploads")):
            exec_remote(c, "mkdir -p %s/deploy/uploads" % REMOTE_DIR, quiet=True)
            sftp = c.open_sftp()
            local_up = os.path.join(LOCAL_ROOT, "uploads")
            count = 0
            for dp, _, fs in os.walk(local_up):
                # Windows 上 relpath 含反斜杠，SFTP 在 Linux 会当成字面字符，必须转成 /
                rel = os.path.relpath(dp, local_up).replace("\\", "/")
                remote_dir = "%s/deploy/uploads/%s" % (REMOTE_DIR, "" if rel == "." else rel)
                try:
                    sftp.stat(remote_dir)
                except IOError:
                    exec_remote(c, "mkdir -p '%s'" % remote_dir, quiet=True)
                for f in fs:
                    sftp.put(os.path.join(dp, f), "%s/%s" % (remote_dir, f))
                    count += 1
            sftp.close()
            print(f"[上传] 历史图片 {count} 个文件")

        # 8) 构建并启动
        exec_remote(c,
                    "cd %s/deploy && docker compose --env-file .env up -d --build" % REMOTE_DIR,
                    timeout=1200)

        # 9) 等待就绪
        print("\n[验证] 等待服务就绪 ...")
        time.sleep(20)
        exec_remote(c,
                    "for i in $(seq 1 30); do "
                    "code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:5174/api/v1/categories); "
                    "if [ \"$code\" = '200' ]; then echo '前台+后端就绪'; break; fi; sleep 3; done",
                    timeout=180)
        exec_remote(c,
                    "curl -s -o /dev/null -w 'admin_http=%{http_code}\\n' http://127.0.0.1:5175/ ; "
                    "docker exec nova-postgres pg_isready -U root -d nova_shop",
                    timeout=60)

        # 10) 状态与访问地址
        exec_remote(c, "cd %s/deploy && docker compose ps" % REMOTE_DIR, timeout=30)
        print("\n" + "=" * 60)
        print("部署完成！访问地址：")
        print("  前台首页   http://%s:5174/" % VM_HOST)
        print("  管理端     http://%s:5175/" % VM_HOST)
        print("  后端接口   http://%s:5174/api/v1/offers（经前台 nginx 反代）" % VM_HOST)
        print("=" * 60)
    finally:
        c.close()


if __name__ == "__main__":
    main()
