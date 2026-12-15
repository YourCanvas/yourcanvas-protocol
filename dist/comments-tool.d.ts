#!/usr/bin/env node
export declare const BASELINE_FILE = "comments-baseline.json";
export type Comment = {
    start: number;
    end: number;
};
export type Rule = "date" | "process" | "id" | "version" | "excuse" | "todo" | "hq" | "directive" | "banner" | "block" | "long" | "restates" | "suppression" | "company";
export type Finding = {
    file: string;
    line: number;
    lines: number;
    rule: Rule;
    error: boolean;
    text: string;
    id: string;
};
export type Repo = {
    tools: ReadonlySet<string>;
    library: boolean;
};
type Lexer = (text: string, file: string) => Comment[];
export declare function lexerFor(file: string, text?: string): Lexer | undefined;
export declare function jsComments(text: string, jsx: boolean): Comment[];
export declare function hashComments(text: string, kind: "shell" | "config" | "python"): Comment[];
export declare function cComments(text: string, lineComments: boolean, from?: number, to?: number): Comment[];
export declare function bodyOf(raw: string): string;
export declare function restatesName(body: string, next: string): boolean;
export declare function checkMarkdown(file: string, text: string): Finding[];
export declare function check(file: string, text: string, repo: Repo): Finding[];
export declare function toolsOf(root: string, files: readonly string[]): Set<string>;
export type Result = {
    findings: Finding[];
    failing: Finding[];
    stale: string[];
    comments: number;
    commentLines: number;
    files: number;
};
export declare function checkRepo(root: string): Result;
export {};
