import { stringify } from 'yaml'
import { testNumeral } from '@/exam/derive'
import type { Exam } from '@/exam/types'
import { PLUGINS } from '@/tests/registry'
import { escapeBlock, escapeInline, escapeValue, fieldLine } from './text'

/** The `papel:` version written to every file. Older versions must keep importing. */
export const FORMAT_VERSION = 1

/**
 * The exam as Papel Markdown (CLAUDE.md §6): a YAML header block, then one
 * `## Test …` section per test. The file contains the answer key.
 */
export function toMarkdown(exam: Exam): string {
  const { header, settings } = exam
  const front = stringify(
    {
      papel: FORMAT_VERSION,
      school: header.school,
      title: header.title,
      subject: header.subject,
      term: header.term,
      paper: settings.paper,
      marginTop: settings.margins.top,
      marginBottom: settings.margins.bottom,
      marginLeft: settings.margins.left,
      marginRight: settings.margins.right,
      continuousNumbering: settings.continuousNumbering,
    },
    { lineWidth: 0 }, // never fold long values onto several lines
  ).trimEnd()

  const out = ['---', front, '---', '']

  exam.tests.forEach((test, i) => {
    const plugin = PLUGINS[test.type]
    // The title text is only for people; the parser reads the {…} tag.
    out.push(`## Test ${testNumeral(i)}. ${plugin.label} {type=${test.type} points=${test.pointsPerItem}}`, '')

    for (const line of test.directions.trim().split(/\r\n|\r|\n/)) {
      const text = line.trim()
      out.push(text ? `> ${escapeInline(text)}` : '>')
    }
    out.push('')

    test.items.forEach((item, n) => {
      const question = (plugin.questionToMarkdown?.(item) ?? escapeBlock(item.q)).split('\n')
      question.forEach((line, k) => out.push((k === 0 ? `${n + 1}. ${line}` : `   ${line}`).trimEnd()))
      for (const line of plugin.toMarkdown(item)) out.push(`   ${line}`)
    })

    // Decoys sit after the list, in a paragraph of their own so Markdown doesn't fold them into the last item.
    if (plugin.usesExtras && test.extras && test.extras.length > 0) {
      out.push('', ...test.extras.map((extra) => fieldLine('Extra', escapeValue(extra))))
    }
    out.push('')
  })

  return out.join('\n').replace(/\n+$/, '\n')
}
