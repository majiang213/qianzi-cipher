/**
 * 千字文编解码器
 * 使用千字文字符进行二进制数据的编码和解码
 *
 * @author MJ
 * @version 2.0
 * Create Time 2025/7/29_00:55
 */
const BASE_WORDS = '闰余成岁律吕调阳云腾致雨露结为霜果珍李柰菜重芥海咸河淡鳞潜羽翔龙师火帝鸟官人皇始制文字乃服衣裳推位让国有虞陶唐吊民伐罪周发殷汤坐朝问道垂拱平章爱育黎首臣伏戎羌遐迩壹体率宾归王鸣凤在树白驹食场化被草木赖及万方盖此身四大五常恭惟鞠养岂敢毁伤女慕贞洁男效才良知过必改得能莫忘罔谈彼短靡恃己长信使可覆器欲难墨悲丝染诗赞羔羊景行维贤克念作圣德建名立形端表正空谷传声虚堂习听祸因恶积福缘善庆尺璧非寸阴是竞资父事君曰严与敬孝当竭力忠则命临深履薄夙兴温凊似兰斯馨如松之盛川流不息渊澄取映容止若思言辞安定笃初诚美慎终宜令荣业所籍甚'
const DECORATION_WORDS = '宇宙洪荒|辰宿列张|秋收冬藏|金生丽水玉出昆冈|剑号巨阙珠称夜光'

export class QianziCodec {
  static dictionary: string[] = BASE_WORDS.split('')
  static decoration: string[] = DECORATION_WORDS.split('|')

  static charToIndexMap: Map<string, number> = new Map(
    this.dictionary.map((ch, i) => [ch, i]),
  )

  /**
   * Uint8Array 编码成千字文字符串
   */
  static encode(bytes: Uint8Array): string {
    let result = ''
    for (const b of bytes) {
      result += this.dictionary[b]
    }
    return result
  }

  /**
   * 千字文字符串解码成 Uint8Array
   */
  static decode(text: string): Uint8Array {
    const arr = []
    for (const ch of text) {
      const index = this.charToIndexMap.get(ch)
      if (index === undefined) {
        throw new Error(`未知字符: ${ch}`)
      }
      arr.push(index)
    }
    return new Uint8Array(arr)
  }

  /**
   * 用千字文名句装饰文本
   */
  static decorate(text: string): string {
    const chars = text.split('')
    const insertions: { pos: number, fragment: string }[] = []
    // 插入开头
    insertions.push({
      pos: 0,
      fragment: this.decoration[Math.floor(Math.random() * this.decoration.length)],
    })
    // 中间插入，按间隔 5~15 插入
    let i = 0
    while (i + 5 < chars.length) {
      const step = Math.floor(Math.random() * 11) + 5 // [5, 15]
      i += step
      if (i >= chars.length - 5)
        break // 剩下不足5个就不插
      insertions.push({
        pos: i,
        fragment: this.decoration[Math.floor(Math.random() * this.decoration.length)],
      })
    }
    // 插入结尾
    insertions.push({
      pos: chars.length,
      fragment: this.decoration[Math.floor(Math.random() * this.decoration.length)],
    })
    // 从后往前插，避免位置错乱
    insertions.sort((a, b) => b.pos - a.pos)
    for (const { pos, fragment } of insertions) {
      chars.splice(pos, 0, fragment)
    }
    return chars.join('')
  }

  /**
   * 装饰：千字密钥
   * 使用"天地玄黄"作为密钥标识
   */
  static decorateQianziKey(text: string): string {
    return `天地玄黄${this.decorate(text)}`
  }

  /**
   * 装饰：千字密语
   * 使用"日月盈昃"作为密文标识
   */
  static decorateQianziText(text: string): string {
    return `日月盈昃${this.decorate(text)}`
  }

  /**
   * 装饰：千字密密语（压缩）
   * 使用"寒来暑往"作为压缩密文标识
   */
  static decorateQianziTextCompress(text: string): string {
    return `寒来暑往${this.decorate(text)}`
  }

  /**
   * 去除装饰，还原原始编码文本
   * 移除所有前缀标识（天地玄黄、日月盈昃、寒来暑往）和装饰名句
   */
  static strip(text: string): string {
    const prefixes = '天地玄黄日月盈昃寒来暑往'
    const set = new Set(`${prefixes}${this.decoration.join('')}`)
    let result = ''
    for (const ch of text) {
      if (!set.has(ch)) {
        result += ch
      }
    }
    return result
  }
}
