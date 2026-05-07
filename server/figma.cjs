/**
 * Figma REST API 集成
 * 解析 Figma 文件，提取顶层 Frame 及缩略图
 */

const FIGMA_API = 'https://api.figma.com/v1';

/**
 * 从 Figma URL 中提取 file key
 */
function parseFileKey(url) {
  const match = url.match(/figma\.com\/(file|design)\/([a-zA-Z0-9]+)/);
  return match ? match[2] : null;
}

/**
 * 获取 Figma 文件的顶层 Frame 列表
 */
async function getFileFrames(fileKey, token) {
  // 获取文件结构
  const res = await fetch(`${FIGMA_API}/files/${fileKey}?depth=2`, {
    headers: { 'X-Figma-Token': token },
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Figma API error (${res.status}): ${err}`);
  }

  const data = await res.json();
  const fileName = data.name;

  // 提取第一个 page 下的顶层 Frame/Section
  const page = data.document.children[0];
  const frames = page.children
    .filter(node => node.type === 'FRAME' || node.type === 'SECTION' || node.type === 'COMPONENT_SET')
    .map(frame => ({
      id: frame.id,
      name: frame.name,
      type: frame.type,
      width: frame.absoluteBoundingBox?.width || 0,
      height: frame.absoluteBoundingBox?.height || 0,
    }));

  return { fileName, frames, pageId: page.id };
}

/**
 * 获取指定节点的缩略图 URL
 */
async function getFrameThumbnails(fileKey, nodeIds, token) {
  const ids = nodeIds.join(',');
  const res = await fetch(
    `${FIGMA_API}/images/${fileKey}?ids=${ids}&format=png&scale=0.5`,
    { headers: { 'X-Figma-Token': token } }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Figma Images API error (${res.status}): ${err}`);
  }

  const data = await res.json();
  return data.images; // { "nodeId": "https://..." }
}

/**
 * 获取指定 Frame 的详细节点树（用于代码生成）
 */
async function getFrameDetail(fileKey, nodeId, token) {
  const res = await fetch(
    `${FIGMA_API}/files/${fileKey}/nodes?ids=${nodeId}`,
    { headers: { 'X-Figma-Token': token } }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Figma Nodes API error (${res.status}): ${err}`);
  }

  const data = await res.json();
  return data.nodes[nodeId]?.document || null;
}

module.exports = {
  parseFileKey,
  getFileFrames,
  getFrameThumbnails,
  getFrameDetail,
};
