// North, east, south and west. Local negative Z points from the atrium into each wing.
export const rooms = [
  {name:'Atrium', code:'00', color:'#f26a2a', label:'Central hub', spawn:[-2.85,5.8], facing:[0,-1.2],
    views:[
      [[-3.35,1.66,5.47],[.38,2.05,-1.05]],
      [[4.7,2.05,-4.9],[-1.3,2,1.2]],
      [[-5.15,4.8,-4.6],[1.1,1,1.1]]
    ]},
  {name:'Robotics', code:'01', color:'#ff6626', label:'Android assembly',spawn:[0, -10.4],facing:[0,-16.8],
    views:[
      [[-1.55,1.62,-10.32],[.25,1.71,-16.4]],
      [[.92,1.6,-14.33],[-.08,1.58,-16.27]],
      [[-2.8,1.37,-13.3],[-3,1.56,-16]]
    ]},
  {name:'Object Lab',code:'02',color:'#389cc2', label:'Materials testing',spawn:[10.5,0],facing:[16.7,0],
    views:[
      [[10.45,1.57,1.65],[15,1.32,-.2]],
      [[12.84,1.76,-1.49],[14.72,1.24,-.37]],
      [[16.2,1.6,2.7],[16.9,1.16,-2.7]]
    ]},
  {name:'Energy',code:'03',color:'#ffb035',label:'Power systems',spawn:[0,10.45],facing:[0,15.6],
    views:[
      [[1.6,1.62,10.25],[-.25,1.92,15.4]],
      [[-2.82,1.49,13.75],[0,2,15.6]],
      [[3.2,1.8,17.2],[-.3,1.6,14.6]]
    ]},
  {name:'Botany',code:'04',color:'#42a17b',label:'Hydroponics',spawn:[-10.5,0],facing:[-15,0],
    views:[
      [[-10.36,1.66,-1.41],[-15.3,1.85,-.1]],
      [[-14.12,1.49,2.4],[-16.55,1.8,-.2]],
      [[-16.36,1.63,-2.65],[-15.42,1.4,2.6]]
    ]}
];
export function roomFor(x,z){
  return z < -8 ? 1 : x > 8 ? 2 : z > 8 ? 3 : x < -8 ? 4 : 0;
}
