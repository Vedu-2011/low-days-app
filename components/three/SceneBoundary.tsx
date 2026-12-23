"use client";
import { Component, type ReactNode } from "react";

/** If the 3D code fails to load or draw, the still picture stays and the page goes on. */
export class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}
