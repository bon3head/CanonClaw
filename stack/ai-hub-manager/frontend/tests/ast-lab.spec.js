import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import AstLab from '../src/components/AstLab.vue'

// Mock Worker
const mockWorker = {
  postMessage: vi.fn(),
  terminate: vi.fn(),
  onmessage: null
}

global.Worker = vi.fn().mockImplementation(() => mockWorker)

// Mock URL
global.URL = vi.fn().mockImplementation(() => ({
  href: 'mock-url'
}))

describe('AstLab.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockWorker.onmessage = null
  })

  it('renders initial state correctly', () => {
    const wrapper = mount(AstLab)
    
    expect(wrapper.find('.stat-box .value').text()).toBe('0')
    expect(wrapper.find('.status-box').text()).toContain('BOOTSTRAPPING')
  })

  it('updates byte offset ruler when code is entered', async () => {
    const wrapper = mount(AstLab)
    const textarea = wrapper.find('.bash-editor')
    
    await textarea.setValue('ls -la')
    
    expect(wrapper.find('.byte-ruler').text()).toContain('BYTE_OFFSET: 0x0006')
  })

  it('shows ABORT_INTERRUPT if worker stalls (watchdog)', async () => {
    vi.useFakeTimers()
    const wrapper = mount(AstLab)
    
    // Simulate worker becoming READY
    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'READY' } })
    }
    
    await nextTick()
    await nextTick()
    
    // It goes to BUSY immediately because of initial code
    expect(wrapper.find('.status-box').text()).toBe('BUSY')

    // Fast-forward 500ms
    vi.advanceTimersByTime(501)
    await nextTick()
    
    expect(wrapper.find('.status-box').text()).toBe('ABORT_INTERRUPT')
    vi.useRealTimers()
  })

  it('updates drift stats when RESULT message is received', async () => {
    const wrapper = mount(AstLab)
    
    // Simulate READY
    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'READY' } })
    }
    await nextTick()
    
    // Simulate RESULT
    const mockPayload = {
      oracleNodes: [
        { id: '1', parentId: null, type: 'program', startByte: 0, endByte: 10, driftStatus: 'MATCH', isOracle: true }
      ],
      portNodes: [
        { id: '1', parentId: null, type: 'program', startByte: 0, endByte: 10, driftStatus: 'MATCH', isOracle: false }
      ],
      report: {
        totalNodes: 1,
        extraNodes: 0,
        missingNodes: 0,
        mismatches: 0,
        oracleErrors: 0,
        portErrors: 0,
        oracleTime: 12.5,
        portTime: 0.8,
        processingTime: 15,
        nodeCount: 1,
        verdict: { fidelity: 'PERFECT', speed: 'PORT_FASTER_ADVISORY', overall: 'EXACT_CLONE', speedDelta: 11.7, oracleThroughput: 0, portThroughput: 0 }
      }
    }
    
    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'RESULT', payload: mockPayload } })
    }
    await nextTick()
    await nextTick()

    expect(wrapper.find('.stat-box .value').text()).toBe('1')
    
    // Check latency badges with high precision
    const latencyBadges = wrapper.findAll('.latency-badge')
    expect(latencyBadges[0].text()).toBe('12.500ms')
    expect(latencyBadges[1].text()).toBe('0.800ms')
    
    // Check if node is rendered in the scroller
    expect(wrapper.find('.left-pane .ast-node').exists()).toBe(true)
    expect(wrapper.find('.left-pane .node-type').text()).toBe('program')
  })

  it('displays independent syntax error counts and triggers rejection overlay', async () => {
    const wrapper = mount(AstLab)
    
    const mockPayload = {
      oracleNodes: [],
      portNodes: [],
      report: {
        totalNodes: 0,
        extraNodes: 0,
        missingNodes: 0,
        mismatches: 0,
        oracleErrors: 3,
        portErrors: 1,
        oracleTime: 1,
        portTime: 1,
        processingTime: 2,
        nodeCount: 0,
        verdict: { fidelity: 'FIDELITY_GAP', speed: 'COMPARABLE', overall: 'REGRESSION', speedDelta: 0 }
      }
    }
    
    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'RESULT', payload: mockPayload } })
    }
    await nextTick()
    await nextTick()

    const statBoxes = wrapper.findAll('.stat-box.has-error')
    expect(statBoxes.length).toBe(2)
    expect(statBoxes[0].find('.value').text()).toBe('3') // O_ERR
    expect(statBoxes[1].find('.value').text()).toBe('1') // P_ERR
    
    expect(wrapper.find('.syntax-status').text()).toBe('SYNTAX_INVALID')
    expect(wrapper.find('.rejected-overlay').exists()).toBe(true)
    expect(wrapper.find('.blur-content').exists()).toBe(true)
  })

  it('overall verdict is fidelity-only; port-faster does not promote past EXACT_CLONE (speed is advisory)', async () => {
    const wrapper = mount(AstLab)

    const mockPayload = {
      oracleNodes: [],
      portNodes: [],
      report: {
        totalNodes: 10,
        extraNodes: 0,
        missingNodes: 0,
        mismatches: 0,
        oracleErrors: 0,
        portErrors: 0,
        oracleTime: 5.0,
        portTime: 0.5,
        processingTime: 6,
        nodeCount: 10,
        verdict: {
          fidelity: 'PERFECT',
          speed: 'PORT_FASTER_ADVISORY',
          overall: 'EXACT_CLONE',
          speedDelta: 4.5,
          oracleThroughput: 2,
          portThroughput: 20
        }
      }
    }

    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'RESULT', payload: mockPayload } })
    }
    await nextTick()
    await nextTick()

    expect(wrapper.find('.verdict-value').text()).toBe('EXACT_CLONE')
    expect(wrapper.find('.status-exact_clone').exists()).toBe(true)

    const portLatency = wrapper.findAll('.latency-badge')[1]
    expect(portLatency.classes()).toContain('latency-faster')
    expect(wrapper.find('.advisory-label').text()).toBe('SPEED_ADVISORY:')
  })

  it('applies drift ghosting classes to missing/extra nodes', async () => {
    const wrapper = mount(AstLab)
    
    const mockPayload = {
      oracleNodes: [
        { id: '1', parentId: null, type: 'if_statement', startByte: 0, endByte: 10, driftStatus: 'MISSING', isOracle: true }
      ],
      portNodes: [
        { id: '2', parentId: null, type: 'extra_junk', startByte: 11, endByte: 15, driftStatus: 'EXTRA', isOracle: false }
      ],
      report: { 
        totalNodes: 2, 
        extraNodes: 1, 
        missingNodes: 1, 
        mismatches: 0, 
        oracleErrors: 0, 
        portErrors: 0, 
        oracleTime: 1, 
        portTime: 1, 
        processingTime: 5, 
        nodeCount: 1,
        verdict: { fidelity: 'FIDELITY_GAP', speed: 'COMPARABLE', overall: 'REGRESSION', speedDelta: 0 }
      }
    }
    
    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'RESULT', payload: mockPayload } })
    }
    await nextTick()
    await nextTick()

    expect(wrapper.find('.drift-missing').exists()).toBe(true)
    expect(wrapper.find('.left-pane .drift-missing .node-type').text()).toBe('if_statement')
    
    expect(wrapper.find('.drift-extra').exists()).toBe(true)
    expect(wrapper.find('.right-pane .drift-extra .node-type').text()).toBe('extra_junk')
  })

  it('handles empty input gracefully', async () => {
    const wrapper = mount(AstLab)
    
    // Simulate READY
    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'READY' } })
    }
    await nextTick()
    
    // Simulate RESULT for initial parse
    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'RESULT', payload: { oracleNodes: [], portNodes: [], report: { verdict: {} } } } })
    }
    await nextTick()
    await nextTick()

    const textarea = wrapper.find('.bash-editor')
    await textarea.setValue('')
    
    // Clear previous calls (INIT and initial PARSE)
    mockWorker.postMessage.mockClear()

    // Ensure status is IDLE so it can run
    expect(wrapper.find('.status-box').text()).toBe('IDLE')

    // Click the RUN button
    const runBtn = wrapper.find('.run-btn')
    await runBtn.trigger('click')
    await nextTick()
    
    expect(wrapper.find('.byte-ruler').text()).toContain('0x0000')
    // No error should be thrown, and startWorker should be called
    expect(mockWorker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'PARSE', code: '' }))
  })

  it('manually aborts the worker when ABORT button is clicked', async () => {
    vi.useFakeTimers()
    const wrapper = mount(AstLab)
    
    // Simulate READY
    if (mockWorker.onmessage) {
      mockWorker.onmessage({ data: { type: 'READY' } })
    }
    await nextTick()
    
    // Trigger parse to get into BUSY state
    const runBtn = wrapper.find('.run-btn')
    await runBtn.trigger('click')
    await nextTick()
    expect(wrapper.find('.status-box').text()).toBe('BUSY')

    // Click ABORT
    const abortBtn = wrapper.find('.abort-btn')
    await abortBtn.trigger('click')
    await nextTick()
    
    expect(wrapper.find('.status-box').text()).toBe('ABORT_INTERRUPT')
    expect(mockWorker.terminate).toHaveBeenCalled()
    
    // Fast forward to see it re-init
    vi.advanceTimersByTime(150)
    await nextTick()
    
    // Global.Worker should have been called again (new worker)
    expect(global.Worker).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })
})
