# Electron 应用图标

## 图标文件

- **icon.svg** - 矢量图标源文件（1024x1024）
- **icon.png** - PNG 格式图标（1024x1024），用于应用打包

## 图标设计

- 蓝色渐变背景 (#5b9bd5 到 #3b7ba5)
- 白色"千"字
- 圆角矩形设计（圆角半径 180px）

## 更新图标

如果需要修改图标：

1. 编辑 `icon.svg` 文件
2. 运行转换命令：
   ```bash
   pnpm convert-icon
   ```
3. 重新打包应用：
   ```bash
   pnpm electron:build
   ```

## 打包配置

图标在 `package.json` 的 `build` 配置中引用：
- macOS: 自动生成 .icns 格式
- Windows: 自动生成 .ico 格式
- Linux: 使用 PNG 格式

electron-builder 会自动将 PNG 图标转换为各平台所需的格式。
