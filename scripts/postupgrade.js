// # 执行 `pnpm upgrade` 后会升级 `uniapp` 相关依赖
// # 在升级完后，会自动添加很多无用依赖，这需要删除以减小依赖包体积
// # 只需要执行下面的命令即可

import { exec } from 'node:child_process'
import { promisify } from 'node:util'


const FG_LOG_ENABLE = true


const execPromise = promisify(exec)


const dependencies = [

  '@dcloudio/uni-mp-baidu',
  '@dcloudio/uni-mp-jd',
  '@dcloudio/uni-mp-kuaishou',
  '@dcloudio/uni-mp-qq',
  '@dcloudio/uni-mp-xhs',
  '@dcloudio/uni-quickapp-webview',
]


function log(message, type = 'log') {
  if (FG_LOG_ENABLE) {
    if (type === 'error') {
      console.error(message)
    }
    else {
      console.log(message)
    }
  }
}


async function uninstallDependency(dep) {
  try {
    log(`开始卸载依赖: ${dep}`)
    const { stdout, stderr } = await execPromise(`pnpm un ${dep}`)
    if (stdout) {
      log(`stdout [${dep}]: ${stdout}`)
    }
    if (stderr) {
      log(`stderr [${dep}]: ${stderr}`, 'error')
    }
    log(`成功卸载依赖: ${dep}`)
    return true
  }
  catch (error) {

    log(`卸载依赖 ${dep} 失败: ${error.message}`, 'error')
    return false
  }
}


async function uninstallAllDependencies() {
  log(`开始串行卸载 ${dependencies.length} 个依赖包...`)

  let successCount = 0
  let failedCount = 0


  for (const dep of dependencies) {
    const success = await uninstallDependency(dep)
    if (success) {
      successCount++
    }
    else {
      failedCount++
    }


    await new Promise(resolve => setTimeout(resolve, 100))
  }

  log(`卸载操作完成: 成功 ${successCount} 个, 失败 ${failedCount} 个`)
}


uninstallAllDependencies().catch((err) => {
  log(`串行卸载过程中出现未捕获的错误: ${err}`, 'error')
})
