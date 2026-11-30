import { fireEvent, render, screen } from '@testing-library/react-native';

import { campusPois } from '@/data/campus-pois';
import { PoiDetailCard, type CheckInSlot } from '@/modules/map/poi-detail-card';
import { NavigationView } from '@/modules/map/navigation/navigation-view';

jest.mock('@/modules/siggi/appearance/siggi-avatar', () => ({ SiggiAvatar: () => null }));

const poi = campusPois.find((p) => p.id === 'us-c')!;
const arrived = {
  activeStepIndex: 0,
  distanceToNextManeuver: 0,
  remainingMeters: 0,
  remainingSeconds: 0,
  arrived: true,
  offRoute: false,
};

describe('camera action slot (photo / catch)', () => {
  it('POI card shows the photo button, not Check in, and opens the camera', async () => {
    const onOpen = jest.fn();
    const slot: CheckInSlot = { status: 'camera', kind: 'photo', withinRange: true, onOpen };
    await render(<PoiDetailCard poi={poi} onClose={jest.fn()} checkIn={slot} />);
    expect(screen.queryByText('Check in')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Take a photo with Siggi'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('POI card disables the camera action while too far away', async () => {
    const onOpen = jest.fn();
    await render(
      <PoiDetailCard
        poi={poi}
        onClose={jest.fn()}
        checkIn={{ status: 'camera', kind: 'photo', withinRange: false, onOpen }}
      />
    );
    await fireEvent.press(screen.getByLabelText('Too far away'));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('arrival card shows the photo button instead of Check in', async () => {
    const onOpen = jest.fn();
    await render(
      <NavigationView
        steps={[]}
        progress={arrived}
        destinationName="US-C"
        rerouting={false}
        simulate={{ enabled: false, onToggle: jest.fn(), speedMultiplier: 1, onCycleSpeed: jest.fn() }}
        onExit={jest.fn()}
        arrivalCheckIn={{ status: 'camera', kind: 'photo', withinRange: true, onOpen }}
      />
    );
    expect(screen.queryByLabelText('Check in')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Take a photo with Siggi'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('arrival card shows the catch button for a figure zone', async () => {
    const onOpen = jest.fn();
    await render(
      <NavigationView
        steps={[]}
        progress={arrived}
        destinationName="Mauer-Siggi"
        rerouting={false}
        simulate={{ enabled: false, onToggle: jest.fn(), speedMultiplier: 1, onCycleSpeed: jest.fn() }}
        onExit={jest.fn()}
        arrivalCheckIn={{ status: 'camera', kind: 'catch', withinRange: true, onOpen }}
      />
    );
    await fireEvent.press(screen.getByLabelText('Catch Siggi'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe('POI card next station', () => {
  it('offers the next station once the check-in is completed', async () => {
    const onContinue = jest.fn();
    await render(
      <PoiDetailCard
        poi={poi}
        onClose={jest.fn()}
        checkIn={{ status: 'completed' }}
        nextStation={{ task: 'Find: Mensa', distance: '80 m', loading: false, onContinue }}
      />
    );
    expect(screen.getByText('Up next')).toBeOnTheScreen();
    expect(screen.getByText('Find: Mensa · 80 m')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Continue to next station'));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('shows no next-station button without a next station', async () => {
    await render(<PoiDetailCard poi={poi} onClose={jest.fn()} checkIn={{ status: 'completed' }} />);
    expect(screen.queryByLabelText('Continue to next station')).toBeNull();
  });
});

describe('POI card Route button', () => {
  const onRoute = jest.fn();

  it('is hidden when a next station is offered', async () => {
    await render(
      <PoiDetailCard
        poi={poi}
        onClose={jest.fn()}
        onRoute={onRoute}
        checkIn={{ status: 'completed' }}
        nextStation={{ task: 'Find: Mensa', loading: false, onContinue: jest.fn() }}
      />
    );
    expect(screen.queryByLabelText('Route')).toBeNull();
  });

  it('is hidden while a check-in is possible in range', async () => {
    await render(
      <PoiDetailCard
        poi={poi}
        onClose={jest.fn()}
        onRoute={onRoute}
        checkIn={{ status: 'active', withinRange: true, onCheckIn: jest.fn() }}
      />
    );
    expect(screen.queryByLabelText('Route')).toBeNull();
    expect(screen.getByLabelText('Check in')).toBeOnTheScreen();
  });

  it('stays when out of range without a next station', async () => {
    await render(
      <PoiDetailCard
        poi={poi}
        onClose={jest.fn()}
        onRoute={onRoute}
        checkIn={{ status: 'active', withinRange: false, onCheckIn: jest.fn() }}
      />
    );
    expect(screen.getByLabelText('Route')).toBeOnTheScreen();
  });
});
