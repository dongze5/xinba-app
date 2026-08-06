import type { Plugin } from 'vite'
import path from 'node:path'
import process from 'node:process'
import fs from 'fs-extra'


export interface CopyNativeResourcesOptions {

  enable?: boolean

  sourceDir?: string

  targetDirName?: string

  verbose?: boolean

  logPrefix?: string
}


const DEFAULT_OPTIONS: Required<CopyNativeResourcesOptions> = {
  enable: true,
  sourceDir: 'nativeplugins',
  targetDirName: 'nativeplugins',
  verbose: true,
  logPrefix: '[copy-native-resources]',
}


export function copyNativeResources(options: CopyNativeResourcesOptions = {}): Plugin {
  const config = { ...DEFAULT_OPTIONS, ...options }


  if (!config.enable) {
    return {
      name: 'copy-native-resources-disabled',
      apply: 'build',
      writeBundle() {

      },
    }
  }

  return {
    name: 'copy-native-resources',
    apply: 'build',
    enforce: 'post',

    async writeBundle() {
      const { sourceDir, targetDirName, verbose, logPrefix } = config

      try {

        const projectRoot = process.cwd()


        const sourcePath = path.resolve(projectRoot, sourceDir)




        const buildMode = process.env.NODE_ENV === 'production' ? 'build' : 'dev'
        const platform = process.env.UNI_PLATFORM || 'app'
        const targetPath = path.resolve(
          projectRoot,
          'dist',
          buildMode,
          platform,
          targetDirName,
        )



        const sourceExists = await fs.pathExists(sourcePath)
        if (!sourceExists) {
          if (verbose) {
            console.warn(`${logPrefix} 源目录不存在，跳过复制操作`)
            console.warn(`${logPrefix} 源目录路径: ${sourcePath}`)
            console.warn(`${logPrefix} 如需使用本地原生插件，请在项目根目录创建 nativeplugins 目录`)
            console.warn(`${logPrefix} 并按照官方文档放入原生插件文件`)
            console.warn(`${logPrefix} 参考: https://uniapp.dcloud.net.cn/plugin/native-plugin.html`)
          }
          return
        }



        const sourceFiles = await fs.readdir(sourcePath)
        if (sourceFiles.length === 0) {
          if (verbose) {
            console.warn(`${logPrefix} 源目录为空，跳过复制操作`)
            console.warn(`${logPrefix} 源目录路径: ${sourcePath}`)
            console.warn(`${logPrefix} 请在 nativeplugins 目录中放入原生插件文件`)
          }
          return
        }


        await fs.ensureDir(targetPath)

        if (verbose) {
          console.log(`${logPrefix} 开始复制 UniApp 本地原生插件...`)
          console.log(`${logPrefix} 源目录: ${sourcePath}`)
          console.log(`${logPrefix} 目标目录: ${targetPath}`)
          console.log(`${logPrefix} 构建模式: ${buildMode}`)
          console.log(`${logPrefix} 目标平台: ${platform}`)
          console.log(`${logPrefix} 发现 ${sourceFiles.length} 个原生插件文件/目录`)
        }



        await fs.copy(sourcePath, targetPath, {
          overwrite: true,
          errorOnExist: false,
          preserveTimestamps: true,
        })

        console.log(`${logPrefix} ✅ UniApp 本地原生插件复制完成: ${sourcePath} -> ${targetPath}`)
        console.log(`${logPrefix} 已成功复制 ${sourceFiles.length} 个文件/目录到构建目录`)
      }
      catch (error) {
        console.error(`${config.logPrefix} ❌ 复制 UniApp 本地原生插件失败:`, error)
        console.error(`${config.logPrefix} 错误详情:`, error instanceof Error ? error.message : String(error))
        console.error(`${config.logPrefix} 请检查源目录权限和磁盘空间`)

      }
    },
  }
}


export function createCopyNativeResourcesPlugin(
  enable: boolean = true,
  options: Omit<CopyNativeResourcesOptions, 'enable'> = {},
): Plugin {
  return copyNativeResources({ enable, ...options })
}
