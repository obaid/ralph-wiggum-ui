import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { existsSync } from 'fs';
import which from 'which';
import {
  checkNodeVersion,
  checkClaudeCodeInstalled,
  checkGitInstalled,
  checkGitRepository,
  checkRalphDirNotExists,
  checkRalphDirExists,
  checkPackageJson,
} from './preflight.js';

// Mock modules
vi.mock('fs', () => ({
  existsSync: vi.fn(),
}));

vi.mock('which', () => ({
  default: vi.fn(),
}));

describe('preflight checks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('checkNodeVersion', () => {
    it('should pass for Node 18+', () => {
      const result = checkNodeVersion();
      // We're running in Node 18+, so this should pass
      expect(result.passed).toBe(true);
      expect(result.required).toBe(true);
      expect(result.name).toBe('Node.js version');
    });
  });

  describe('checkClaudeCodeInstalled', () => {
    it('should pass when claude CLI is found', async () => {
      vi.mocked(which).mockResolvedValue('/usr/local/bin/claude');

      const result = await checkClaudeCodeInstalled();
      expect(result.passed).toBe(true);
      expect(result.message).toContain('/usr/local/bin/claude');
    });

    it('should fail when claude CLI is not found', async () => {
      vi.mocked(which).mockRejectedValue(new Error('not found'));

      const result = await checkClaudeCodeInstalled();
      expect(result.passed).toBe(false);
      expect(result.message).toContain('not found');
    });
  });

  describe('checkGitInstalled', () => {
    it('should pass when git is found', async () => {
      vi.mocked(which).mockResolvedValue('/usr/bin/git');

      const result = await checkGitInstalled();
      expect(result.passed).toBe(true);
    });

    it('should fail when git is not found', async () => {
      vi.mocked(which).mockRejectedValue(new Error('not found'));

      const result = await checkGitInstalled();
      expect(result.passed).toBe(false);
    });
  });

  describe('checkGitRepository', () => {
    it('should pass when .git directory exists', () => {
      vi.mocked(existsSync).mockReturnValue(true);

      const result = checkGitRepository('/test/dir');
      expect(result.passed).toBe(true);
      expect(existsSync).toHaveBeenCalledWith('/test/dir/.git');
    });

    it('should fail when .git directory does not exist', () => {
      vi.mocked(existsSync).mockReturnValue(false);

      const result = checkGitRepository('/test/dir');
      expect(result.passed).toBe(false);
    });
  });

  describe('checkRalphDirNotExists', () => {
    it('should pass when .ralph-wiggum-ui does not exist', () => {
      vi.mocked(existsSync).mockReturnValue(false);

      const result = checkRalphDirNotExists('/test/dir');
      expect(result.passed).toBe(true);
    });

    it('should fail when .ralph-wiggum-ui exists', () => {
      vi.mocked(existsSync).mockReturnValue(true);

      const result = checkRalphDirNotExists('/test/dir');
      expect(result.passed).toBe(false);
    });
  });

  describe('checkRalphDirExists', () => {
    it('should pass when .ralph-wiggum-ui exists', () => {
      vi.mocked(existsSync).mockReturnValue(true);

      const result = checkRalphDirExists('/test/dir');
      expect(result.passed).toBe(true);
    });

    it('should fail when .ralph-wiggum-ui does not exist', () => {
      vi.mocked(existsSync).mockReturnValue(false);

      const result = checkRalphDirExists('/test/dir');
      expect(result.passed).toBe(false);
    });
  });

  describe('checkPackageJson', () => {
    it('should pass when package.json exists', () => {
      vi.mocked(existsSync).mockReturnValue(true);

      const result = checkPackageJson('/test/dir');
      expect(result.passed).toBe(true);
      expect(result.required).toBe(false); // Not required
    });

    it('should not fail when package.json does not exist (not required)', () => {
      vi.mocked(existsSync).mockReturnValue(false);

      const result = checkPackageJson('/test/dir');
      expect(result.passed).toBe(false);
      expect(result.required).toBe(false); // Just a warning
    });
  });
});
