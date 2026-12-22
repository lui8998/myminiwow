import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, ShieldPlus, Users } from 'lucide-react';
import { localizeHeroName } from '../i18n/locale';
import { useGameStore } from '../store/useGameStore';

const QUICK_CHATS_ZH = [
  { label: '残血求奶!', text: '残血求奶! 快来帮忙抬血!' },
  { label: '求组刷本', text: '求组刷本，来猛男一起推图!' },
  { label: '战车集合!', text: '大家集合开蒸汽战车冲锋!' },
];

const QUICK_CHATS_EN = [
  { label: 'Need Heals!', text: 'Low HP, need heals!' },
  { label: 'LFG Dungeon', text: 'Anyone up for a dungeon group?' },
  { label: 'Rally Rig!', text: 'Rally up, deploying the War-Rig!' },
];

/**
 * Compact Collapsible Live MMO Fellow Players & Realm Chat Widget
 * Zero backdrop-blur; docks cleanly on the right HUD column above the micro-menu.
 */
export const FellowRealmChatWidget: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const sendRealmChat = useGameStore((s) => s.sendRealmChat);
  const callFellowAssist = useGameStore((s) => s.callFellowAssist);

  const [collapsed, setCollapsed] = useState(true);
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const realm = snapshot?.fellowRealm;
  const chatLen = realm?.chat.length ?? 0;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatLen, collapsed]);

  if (!snapshot || !realm) return null;

  const quickChats = lang === 'zh' ? QUICK_CHATS_ZH : QUICK_CHATS_EN;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    sendRealmChat(trimmed);
    setDraft('');
  };

  return (
    <div
      data-testid="fellow-realm-chat-widget"
      className={`${
        collapsed ? 'w-auto' : 'w-[290px]'
      } mmo-panel-subtle pointer-events-auto rounded overflow-hidden flex flex-col`}
    >
      {/* Compact Iconic Header Bar */}
      <div className="flex items-center justify-between gap-1.5 px-2 py-1 bg-[#141926]/90 border-b border-[#c89b3c]/25">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setCollapsed((v) => !v);
          }}
          title={lang === 'zh' ? `同服冒险者 (${realm.onlineCount} 在线) — 点击展开聊天` : `Realm Fellows (${realm.onlineCount} Online) — Click to toggle chat`}
          className="flex items-center gap-1.5 min-w-0 cursor-pointer hover:text-[#f0d078]"
        >
          <Users className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
          <span className="text-[11px] font-mono-nums font-bold text-[#7dd3fc] shrink-0">
            {realm.onlineCount}
          </span>
          <MessageSquare className="w-3 h-3 text-[#c89b3c] shrink-0" />
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="fellow-call-assist-btn"
            tabIndex={-1}
            title={lang === 'zh' ? '呼唤附近同服玩家协战支援' : 'Call Nearby Fellows to Assist'}
            onClick={(e) => {
              e.currentTarget.blur();
              callFellowAssist();
            }}
            className="p-1 rounded-xs bg-[#0e344d] hover:bg-[#144a6e] border border-[#38bdf8]/60 text-[#bae6fd] flex items-center justify-center cursor-pointer"
          >
            <ShieldPlus className="w-3 h-3" />
          </button>

          {!collapsed && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setCollapsed(true);
              }}
              aria-label="Collapse Realm Chat"
              className="px-1 py-0.5 text-[10px] text-[#9b9587] hover:text-white cursor-pointer"
            >
              −
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Nearby Fellow Players Strip */}
          <div className="px-2 py-1 bg-[#10141f] border-b border-white/8 flex items-center gap-1 overflow-x-auto">
            {realm.players.slice(0, 5).map((fp) => {
              const assisting = fp.activity === 'ASSISTING';
              return (
                <button
                  key={fp.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    callFellowAssist(fp.id);
                  }}
                  title={`${fp.name} <${fp.guild}> Lv.${fp.level} — ${lang === 'zh' ? '点击呼唤协战' : 'Click to call assist'}`}
                  className={`px-1.5 py-0.5 rounded-xs text-[9px] font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                    assisting
                      ? 'bg-[#123347] border-[#38bdf8] text-[#e0f2fe]'
                      : 'bg-[#171c2b] border-white/10 text-[#cbd5e1] hover:border-[#38bdf8]/60'
                  }`}
                >
                  {fp.name}
                  {assisting ? '✦' : ''}
                </button>
              );
            })}
          </div>

          {/* Scrollable Live MMO Chat Log */}
          <div
            ref={scrollRef}
            data-testid="fellow-chat-log"
            className="px-2 py-1.5 h-[88px] overflow-y-auto space-y-1 text-[10px] leading-snug"
          >
            {realm.chat.slice(-14).map((msg) => {
              const channelTag =
                msg.channel === 'WORLD'
                  ? lang === 'zh'
                    ? '[世界]'
                    : '[World]'
                  : msg.channel === 'GUILD'
                  ? lang === 'zh'
                    ? '[公会]'
                    : '[Guild]'
                  : msg.channel === 'SAY'
                  ? lang === 'zh'
                    ? '[附近]'
                    : '[Say]'
                  : lang === 'zh'
                  ? '[小队]'
                  : '[Party]';
              const tagColor =
                msg.channel === 'WORLD'
                  ? 'text-[#fbbf24]'
                  : msg.channel === 'GUILD'
                  ? 'text-[#4ade80]'
                  : msg.channel === 'SAY'
                  ? 'text-[#7dd3fc]'
                  : 'text-[#c084fc]';

              return (
                <div key={msg.id} className="break-words">
                  <span className={`font-bold mr-1 ${tagColor}`}>{channelTag}</span>
                  <span
                    className={`font-bold mr-1 ${
                      msg.isSelf ? 'text-[#ffd166]' : 'text-[#93c5fd]'
                    }`}
                  >
                    {msg.isSelf
                      ? localizeHeroName(lang, msg.senderClass ?? 'DAWNBRINGER', msg.senderName)
                      : msg.senderName}
                    :
                  </span>
                  <span className="text-[#e2ddd0]">{msg.text}</span>
                </div>
              );
            })}
          </div>

          {/* Quick Chat Chips + Input */}
          <div className="px-2 pb-1.5 pt-1 border-t border-white/10 bg-[#10131d] space-y-1">
            <div className="flex items-center gap-1">
              {quickChats.map((qc, idx) => (
                <button
                  key={qc.label}
                  type="button"
                  data-testid={`fellow-quickchat-${idx}`}
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    sendRealmChat(qc.text);
                  }}
                  className="flex-1 px-1 py-0.5 rounded-xs bg-[#181f30] hover:bg-[#24304a] border border-white/12 text-[9px] font-semibold text-[#cbd5e1] hover:text-[#f0d078] cursor-pointer truncate"
                >
                  {qc.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-1">
              <input
                type="text"
                data-testid="fellow-chat-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={lang === 'zh' ? '和同服玩家聊天…' : 'Chat with realm fellows...'}
                maxLength={80}
                className="flex-1 min-w-0 px-2 py-1 rounded-xs bg-[#090c12] border border-[#c89b3c]/35 focus:border-[#f0d078] focus:outline-none text-[10px] text-[#f3eee2] placeholder:text-[#6b7280]"
              />
              <button
                type="submit"
                data-testid="fellow-chat-send-btn"
                className="px-2 py-1 rounded-xs bg-[#c89b3c] hover:bg-[#e0b24d] text-[#0c0e14] text-[10px] font-bold flex items-center gap-0.5 cursor-pointer shrink-0"
              >
                <Send className="w-2.5 h-2.5" />
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
};
