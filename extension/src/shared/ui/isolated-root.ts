import tokensCss from './tokens.css?inline';

/**
 * Outlook 화면 안에 끼워 넣는 작은 UI(배지, 칩)를 Shadow DOM으로 감싼다.
 * Outlook CSS와 우리 CSS가 서로 섞이지 않게 하기 위함.
 * @param tagName 하이픈이 들어간 이름 (예: 'eia-priority-badge')
 */
export function createIsolatedRoot(tagName: string, cssText = '') {
  const host = document.createElement(tagName);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = tokensCss + cssText;
  const container = document.createElement('div');
  shadow.append(style, container);
  return { host, container };
}
