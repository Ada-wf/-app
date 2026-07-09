const fs = require("fs");
const path = require("path");
const { Client } = require("ssh2");
const scp2 = require("scp2");

const HOST = "162.14.99.2";
const USER = "Administrator";
const PASS = "Tt20050902..";
const REMOTE_DIR = "C:\\wwwroot\\qiuzhicity";
const LOCAL_DIR = "D:\\求职城市网";

// Files/dirs to exclude
const EXCLUDE = new Set(["node_modules", ".next", ".velite", ".git", ".server.log"]);

function execCommand(conn, cmd) {
  return new Promise((resolve, reject) => {
    conn.exec(cmd, (err, stream) => {
      if (err) return reject(err);
      let stdout = "";
      let stderr = "";
      stream.on("data", (d) => { stdout += d.toString(); });
      stream.stderr.on("data", (d) => { stderr += d.toString(); });
      stream.on("close", (code) => {
        if (code === 0) resolve(stdout);
        else reject(new Error("Exit code " + code + ": " + stderr));
      });
    });
  });
}

async function run() {
  console.log("[1/5] 连接服务器...");
  const conn = new Client();
  await new Promise((resolve, reject) => {
    conn.on("ready", () => { console.log("  已连接"); resolve(); });
    conn.on("error", reject);
    conn.connect({ host: HOST, username: USER, password: PASS, readyTimeout: 10000 });
  });

  try {
    console.log("[2/5] 创建远程目录...");
    try {
      await execCommand(conn, `if not exist "${REMOTE_DIR}" mkdir "${REMOTE_DIR}"`);
      console.log("  目录已就绪");
    } catch (e) {
      console.log("  目录已存在或已创建");
    }

    console.log("[3/5] 上传文件...");
    const files = [];
    function walk(dir, relative) {
      for (const item of fs.readdirSync(dir)) {
        if (EXCLUDE.has(item)) continue;
        const full = path.join(dir, item);
        const rel = relative ? relative + "/" + item : item;
        if (fs.statSync(full).isDirectory()) {
          walk(full, rel);
        } else {
          files.push({ local: full, remote: path.posix.join(...rel.split("\\").filter(Boolean)) });
        }
      }
    }
    walk(LOCAL_DIR, "");
    
    let count = 0;
    const total = files.length;
    for (const f of files) {
      const remotePath = REMOTE_DIR.replace(/\\/g, "/").replace(/^C:/, "C:") + "/" + f.remote;
      await new Promise((resolve, reject) => {
        scp2.upload(f.local, { host: HOST, username: USER, password: PASS, path: remotePath }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      count++;
      if (count % 50 === 0 || count === total) {
        console.log(`  已上传 ${count}/${total}`);
      }
    }
    console.log(`  文件上传完成 (${total} 个文件)`);

    console.log("[4/5] 安装依赖 (npm install)...");
    const installOut = await execCommand(conn, `cd "${REMOTE_DIR}" && npm install`);
    console.log("  npm install 完成");
    console.log(installOut.slice(0, 500));

    console.log("[5/5] 构建项目 (npm run build)...");
    const buildOut = await execCommand(conn, `cd "${REMOTE_DIR}" && npm run build`);
    console.log("  npm run build 完成");
    console.log(buildOut.slice(0, 1000));

    console.log("\n=== 部署成功! ===");
    console.log("访问 http://162.14.99.2:3000 查看");
    console.log("如果端口不通，在宝塔面板 -> 安全 -> 放行 3000 端口");
  } catch (err) {
    console.error("部署失败:", err.message);
  } finally {
    conn.end();
  }
}

run();
