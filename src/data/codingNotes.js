export const codingNoteModules = [
  {
    title: 'HTML',
    lessons: [
      {
        title: 'HTML page structure',
        summary: 'Build a valid page and organize content with meaningful elements.',
        content: `## What HTML does

HTML describes the structure and meaning of a web page. Elements are written with tags, and most elements have an opening tag, content, and a closing tag. Use elements for their meaning rather than choosing them only for their default appearance.

\`\`\`html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>My first page</title>
  </head>
  <body>
    <header><h1>Community Garden</h1></header>
    <main>
      <p>We grow vegetables together.</p>
    </main>
  </body>
</html>
\`\`\`

The \`head\` contains page information; the \`body\` contains visible content. A page should have one main heading and a logical heading order. Elements such as \`header\`, \`nav\`, \`main\`, \`section\`, and \`footer\` help people and assistive technology understand the page.

### Try it
Create a page about a hobby. Add a title, one main heading, two sections, and a footer.

Reference: [W3Schools HTML Tutorial](https://www.w3schools.com/html/default.asp)`,
      },
      {
        title: 'HTML links, images and forms',
        summary: 'Connect pages, describe images, and collect accessible input.',
        content: `## Links and images

Use an anchor with a descriptive destination to link to another page. An image needs useful alternative text when it conveys information; decorative images should have empty alternative text.

\`\`\`html
<a href="/events">Upcoming events</a>
<img src="garden.jpg" alt="Volunteers planting seedlings">
\`\`\`

## Forms

Associate every input with a visible label. Choose an input type that matches the data, and mark required fields clearly. The browser can help with basic validation, but the server must validate submitted data too.

\`\`\`html
<form action="/signup" method="post">
  <label for="email">Email address</label>
  <input id="email" name="email" type="email" required>
  <button type="submit">Join</button>
</form>
\`\`\`

### Try it
Add a contact link, an image with appropriate alternative text, and a small form with a name and email field.

Reference: [W3Schools HTML Tutorial](https://www.w3schools.com/html/default.asp)`,
      },
    ],
  },
  {
    title: 'CSS',
    lessons: [
      {
        title: 'CSS selectors and the box model',
        summary: 'Select elements and control spacing, borders and sizing.',
        content: `## Rules and selectors

A CSS rule pairs a selector with declarations. A class selector can be reused; an ID selector should identify a unique element. When rules compete, specificity and source order affect which declaration wins, so keep selectors simple.

\`\`\`css
.card {
  padding: 1rem;
  border: 1px solid #cbd5e1;
  border-radius: 0.5rem;
  background: white;
}
\`\`\`

Each element is laid out as a box: content, padding, border, and margin. Setting \`box-sizing: border-box\` makes declared width include padding and border, which is often easier to reason about.

\`\`\`css
* {
  box-sizing: border-box;
}
\`\`\`

### Try it
Style a notice card with a class selector. Adjust its padding, border, and outside margin separately.

Reference: [W3Schools CSS Tutorial](https://www.w3schools.com/css/default.asp)`,
      },
      {
        title: 'Responsive layouts with Flexbox and Grid',
        summary: 'Arrange content that adapts to narrow and wide screens.',
        content: `## Choose a layout tool

Flexbox is useful for arranging items along one main axis, such as a navigation row. Grid is useful when a layout needs rows and columns together. Both can wrap or resize as available space changes.

\`\`\`css
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 1rem;
}
\`\`\`

Use flexible widths instead of fixed page-wide pixel sizes. A media query can make a targeted change at a chosen viewport width, but layouts that naturally wrap often need fewer breakpoints.

### Try it
Make three information cards display in columns when space permits and stack on a phone-sized screen.

Reference: [W3Schools CSS Tutorial](https://www.w3schools.com/css/default.asp)`,
      },
    ],
  },
  {
    title: 'JavaScript',
    lessons: [
      {
        title: 'JavaScript values, functions and decisions',
        summary: 'Use variables, functions and conditions to express program logic.',
        content: `## Values and variables

Use \`const\` for a binding that will not be reassigned and \`let\` when reassignment is needed. Values have types such as strings, numbers, booleans, arrays, and objects. Prefer clear names and keep values close to where they are used.

\`\`\`js
const learnerName = 'Amina';
let completedLessons = 0;

function greeting(name) {
  return \`Welcome, \${name}!\`;
}

if (completedLessons === 0) {
  console.log(greeting(learnerName));
}
\`\`\`

Functions package reusable work. Parameters provide input and \`return\` gives a result back to the caller. Use strict comparisons such as \`===\` to avoid unexpected type conversion.

### Try it
Write a function that accepts a score and returns whether it meets a passing mark.

Reference: [W3Schools JavaScript Tutorial](https://www.w3schools.com/js/default.asp)`,
      },
      {
        title: 'JavaScript arrays, objects and page events',
        summary: 'Represent collections and respond to user actions in the browser.',
        content: `## Collections

An array stores an ordered list. An object stores named properties. Array methods such as \`map\` and \`filter\` can transform or select items without manually managing an index.

\`\`\`js
const learner = { name: 'Amina', completed: 3 };
const lessons = ['HTML', 'CSS', 'JavaScript'];
const remaining = lessons.filter((lesson) => lesson !== 'HTML');
\`\`\`

## DOM events

Select an element and register a handler for an event such as a button click. Use \`textContent\` when inserting plain text from a user; do not treat untrusted text as HTML.

\`\`\`js
const button = document.querySelector('#show-message');
const output = document.querySelector('#message');

button.addEventListener('click', () => {
  output.textContent = 'Your work has been saved.';
});
\`\`\`

### Try it
Create a list of tasks and a button that displays how many tasks remain.

Reference: [W3Schools JavaScript Tutorial](https://www.w3schools.com/js/default.asp)`,
      },
    ],
  },
  {
    title: 'React',
    lessons: [
      {
        title: 'React components, JSX and props',
        summary: 'Compose a user interface from reusable components.',
        content: `## Components

A React component is a JavaScript function that returns interface elements. JSX looks like HTML but is JavaScript syntax: use \`className\` for CSS classes, close elements, and put JavaScript expressions inside braces.

\`\`\`jsx
function WelcomeCard({ name }) {
  return (
    <section className="card">
      <h2>Welcome, {name}</h2>
      <p>Choose a lesson to continue.</p>
    </section>
  );
}
\`\`\`

Props are inputs passed by a parent component. Treat props as read-only. Split a page into components when a part has a clear responsibility or can be reused.

### Try it
Create a \`LessonCard\` component that accepts a title and completion status as props.

Reference: [W3Schools React Tutorial](https://www.w3schools.com/react/default.asp)`,
      },
      {
        title: 'React state, events and lists',
        summary: 'Keep interactive values in state and render collections reliably.',
        content: `## State

State is data that can change while a component is on screen. The \`useState\` hook gives a component the current value and a setter. Calling the setter asks React to render the updated interface.

\`\`\`jsx
import { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);

  return (
    <button onClick={() => setCount((current) => current + 1)}>
      Completed {count} lessons
    </button>
  );
}
\`\`\`

For lists, use \`map\` and give each rendered item a stable key from its data. Do not use an array position as a key if items can be reordered or removed.

### Try it
Render a list of lessons and add a button that marks one lesson complete.

Reference: [W3Schools React Tutorial](https://www.w3schools.com/react/default.asp)`,
      },
    ],
  },
  {
    title: 'Node.js',
    lessons: [
      {
        title: 'Node.js, modules and npm',
        summary: 'Run JavaScript outside the browser and manage project packages.',
        content: `## The Node.js runtime

Node.js runs JavaScript programs on a computer or server, without a browser page. Start a script with \`node filename.js\`. A project commonly stores its name, scripts, and dependency information in \`package.json\`.

Modules let files share functions and values. Use one module system consistently in a project; an ES module file can export and import values like this:

\`\`\`js
// greetings.js
export function greet(name) {
  return \`Hello, \${name}\`;
}

// app.js
import { greet } from './greetings.js';
console.log(greet('Amina'));
\`\`\`

Use npm to install dependencies declared by a project and to run its scripts. Review a package's purpose and trustworthiness before adding it.

### Try it
Create a small Node.js script that imports a function from another file and prints its result.

Reference: [W3Schools Node.js Tutorial](https://www.w3schools.com/nodejs/default.asp)`,
      },
      {
        title: 'Create a small HTTP server',
        summary: 'Handle requests and send responses from a Node.js server.',
        content: `## Request and response

An HTTP server receives a request and sends a response. A response should include an appropriate status code and content type. Keep request handling explicit, and do not assume that incoming data is valid.

\`\`\`js
import { createServer } from 'node:http';

const server = createServer((request, response) => {
  if (request.url === '/' && request.method === 'GET') {
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Hello from Node.js');
    return;
  }

  response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  response.end('Not found');
});

server.listen(3000, () => {
  console.log('Server listening on port 3000');
});
\`\`\`

Do not expose secrets in source code or return internal error details to public clients. In a real deployment, configure the port and security settings through the environment and follow the hosting platform's guidance.

### Try it
Add a second route and return a different status and message for it.

Reference: [W3Schools Node.js Tutorial](https://www.w3schools.com/nodejs/default.asp)`,
      },
    ],
  },
  {
    title: 'SQLite',
    lessons: [
      {
        title: 'SQLite tables and basic queries',
        summary: 'Store structured data and read or change it with SQL.',
        content: `## Tables and rows

SQLite stores data in tables. Choose a type and constraints that reflect the data: \`NOT NULL\` prevents missing values, \`DEFAULT\` supplies an initial value, and \`PRIMARY KEY\` identifies each row.

\`\`\`sql
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0
);

INSERT INTO tasks (title) VALUES ('Read the lesson');
SELECT id, title FROM tasks WHERE completed = 0 ORDER BY id;
\`\`\`

Use \`UPDATE\` to change rows and \`DELETE\` to remove them. Always include a suitable \`WHERE\` clause when changing or deleting selected rows; without it, the operation can affect every row.

### Try it
Create a table for books, insert two records, and select books published after a chosen year.

Reference: [W3Schools SQL Tutorial](https://www.w3schools.com/sql/default.asp). SQL dialects differ; check SQLite's documentation when syntax or behavior is SQLite-specific.`,
      },
      {
        title: 'SQLite relationships and joins',
        summary: 'Connect related tables and query their data together.',
        content: `## Relationships

Store one kind of thing per table. A foreign key records a relationship between rows and helps prevent references to missing records. SQLite applications should enable foreign-key enforcement on each database connection.

\`\`\`sql
PRAGMA foreign_keys = ON;

CREATE TABLE courses (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL
);

CREATE TABLE lessons (
  id INTEGER PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id),
  title TEXT NOT NULL
);
\`\`\`

An \`INNER JOIN\` combines matching rows from related tables. Use transactions when several database changes must succeed or fail together. In application code, pass user-provided values as query parameters rather than concatenating them into SQL.

\`\`\`sql
SELECT courses.title, lessons.title
FROM courses
INNER JOIN lessons ON lessons.course_id = courses.id
ORDER BY courses.title, lessons.id;
\`\`\`

### Try it
Add a learners table and enrollments table, then query each learner with the courses they joined.

Reference: [W3Schools SQL Tutorial](https://www.w3schools.com/sql/default.asp). SQL dialects differ; check SQLite's documentation for SQLite-specific details.`,
      },
    ],
  },
];

export function getMissingCodingNotes(modules) {
  return modules.flatMap((module) => {
    const noteModule = codingNoteModules.find(
      ({ title }) => title.toLowerCase() === module.title.trim().toLowerCase(),
    );
    if (!noteModule) return [];

    const existingTitles = new Set(
      module.lessons.map((lesson) => lesson.title.trim().toLowerCase()),
    );
    return noteModule.lessons
      .filter((lesson) => !existingTitles.has(lesson.title.toLowerCase()))
      .map((lesson) => ({ moduleId: module.id, ...lesson }));
  });
}
