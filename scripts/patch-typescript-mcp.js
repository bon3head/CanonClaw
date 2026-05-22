import fs from 'node:fs';
import path from 'node:path';

const filePath = path.join('node_modules', 'typescript-mcp', 'dist', 'typescript-mcp.js');

if (fs.existsSync(filePath)) {
  let content = fs.readFileSync(filePath, 'utf8');
  const oldString = 'const tsFilePath = tsUrl.pathname;';
  const newString = 'const tsFilePath = process.platform === "win32" && tsUrl.pathname.startsWith("/") ? tsUrl.pathname.slice(1) : tsUrl.pathname;';

  if (content.includes(oldString)) {
    content = content.replace(oldString, newString);
    fs.writeFileSync(filePath, content);
    console.log('Successfully patched typescript-mcp for Windows compatibility.');
  } else if (content.includes(newString)) {
    console.log('typescript-mcp is already patched.');
  } else {
    console.error('Could not find the target string in typescript-mcp. Patch failed.');
  }
} else {
  console.error('typescript-mcp not found. Ensure it is installed.');
}
