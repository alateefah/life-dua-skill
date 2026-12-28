import { controlCommand } from '../src/domain/control-command';

describe('controlCommand', () => {
  it.each([
    ['over', 'start-over'],
    ['start over', 'start-over'],
    ['again', 'start-over'],
    ['repeat', 'start-over'],
    ['from the beginning', 'start-over'],
    ['resume', 'resume'],
    ['continue', 'resume'],
    ['Resume.', 'resume'],
    ['pause', 'pause'],
    ['stop', 'stop'],
    ['cancel', 'stop'],
  ])('"%s" is %s', (heard, cmd) => expect(controlCommand(heard)).toBe(cmd));

  it('dua names and unknown words are not commands', () => {
    expect(controlCommand('morning dua')).toBeNull();
    expect(controlCommand('ayatul kursi')).toBeNull();
  });
});
