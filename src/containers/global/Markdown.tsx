import ReactMarkdown, { Components, Options } from 'react-markdown'

// Links in Markdown content open in a new tab so users keep their place in the dashboard
const components: Components = {
    a: ({ node, ...props }) => (
        // eslint-disable-next-line jsx-a11y/anchor-has-content
        <a {...props} target="_blank" rel="noopener noreferrer" />
    ),
}

export default function Markdown(props: Options) {
    return <ReactMarkdown {...props} components={components} />
}
